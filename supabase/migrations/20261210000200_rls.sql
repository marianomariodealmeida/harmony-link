-- Harmony Link · 002 · Row Level Security and access helpers
-- Principle: deny by default, least privilege, and no user-writable privilege fields.

begin;

-- ---------------------------------------------------------------------------
-- Security helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin',
    false
  );
$$;

create or replace function public.is_service_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'role') = 'service_role', false);
$$;

create or replace function public.is_trusted_context()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce((auth.jwt() ->> 'role') = 'service_role', false)
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or session_user in ('postgres', 'supabase_admin')
    -- Only security-definer RPCs set this transaction-local marker.
    or current_setting('harmony.bypass_guards', true) = 'on';
$$;

create or replace function public.current_user_roles()
returns public.app_role[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.roles from public.profiles p where p.id = auth.uid()),
    '{}'::public.app_role[]
  );
$$;

create or replace function public.owns_musician(p_musician_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.musicians m
    where m.id = p_musician_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.owns_church(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.churches c
    where c.id = p_church_id and c.user_id = auth.uid()
  );
$$;

create or replace function public.is_premium(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and p.plan = 'premium'
      and (p.premium_until is null or p.premium_until > now())
  );
$$;

create or replace function public.has_confirmed_booking_for_church(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.booking_requests b
    join public.musicians m on m.id = b.musician_id
    where b.church_id = p_church_id
      and m.user_id = auth.uid()
      and b.status in ('approved', 'completed')
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_service_role() from public;
revoke all on function public.is_trusted_context() from public;
revoke all on function public.current_user_roles() from public;
revoke all on function public.owns_musician(uuid) from public;
revoke all on function public.owns_church(uuid) from public;
revoke all on function public.is_premium(uuid) from public;
revoke all on function public.has_confirmed_booking_for_church(uuid) from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_service_role() to authenticated;
grant execute on function public.is_trusted_context() to authenticated, service_role;
grant execute on function public.current_user_roles() to authenticated;
grant execute on function public.owns_musician(uuid) to authenticated;
grant execute on function public.owns_church(uuid) to authenticated;
grant execute on function public.is_premium(uuid) to authenticated;
grant execute on function public.has_confirmed_booking_for_church(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.musicians enable row level security;
alter table public.churches enable row level security;
alter table public.church_locations enable row level security;
alter table public.availability_slots enable row level security;
alter table public.booking_requests enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.favorites enable row level security;
alter table public.vouchers enable row level security;
alter table public.voucher_redemptions enable row level security;
alter table public.payments enable row level security;
alter table public.advertisements enable row level security;
alter table public.lgpd_requests enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Public marketplace profiles
-- ---------------------------------------------------------------------------
drop policy if exists musicians_read on public.musicians;
create policy musicians_read on public.musicians
  for select to authenticated
  using (is_active or user_id = auth.uid() or public.is_admin());

drop policy if exists musicians_insert_own on public.musicians;
create policy musicians_insert_own on public.musicians
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists musicians_update_own on public.musicians;
create policy musicians_update_own on public.musicians
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists churches_read on public.churches;
create policy churches_read on public.churches
  for select to authenticated
  using (is_active or user_id = auth.uid() or public.is_admin());

drop policy if exists churches_insert_own on public.churches;
create policy churches_insert_own on public.churches
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists churches_update_own on public.churches;
create policy churches_update_own on public.churches
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- The full address is private. Musicians only see it once a booking is approved.
drop policy if exists church_locations_select on public.church_locations;
create policy church_locations_select on public.church_locations
  for select to authenticated
  using (
    public.owns_church(church_id)
    or public.is_admin()
    or public.has_confirmed_booking_for_church(church_id)
  );

drop policy if exists church_locations_write on public.church_locations;
create policy church_locations_write on public.church_locations
  for all to authenticated
  using (public.owns_church(church_id) or public.is_admin())
  with check (public.owns_church(church_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Availability
-- ---------------------------------------------------------------------------
drop policy if exists availability_select on public.availability_slots;
create policy availability_select on public.availability_slots
  for select to authenticated
  using (
    status = 'open'
    or public.owns_musician(musician_id)
    or public.is_admin()
  );

drop policy if exists availability_insert_own on public.availability_slots;
create policy availability_insert_own on public.availability_slots
  for insert to authenticated
  with check (public.owns_musician(musician_id) or public.is_admin());

drop policy if exists availability_update_own on public.availability_slots;
create policy availability_update_own on public.availability_slots
  for update to authenticated
  using (public.owns_musician(musician_id) or public.is_admin())
  with check (public.owns_musician(musician_id) or public.is_admin());

drop policy if exists availability_delete_own on public.availability_slots;
create policy availability_delete_own on public.availability_slots
  for delete to authenticated
  using (public.owns_musician(musician_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
drop policy if exists bookings_select_participants on public.booking_requests;
create policy bookings_select_participants on public.booking_requests
  for select to authenticated
  using (
    public.owns_church(church_id)
    or public.owns_musician(musician_id)
    or public.is_admin()
  );

drop policy if exists bookings_insert_church on public.booking_requests;
create policy bookings_insert_church on public.booking_requests
  for insert to authenticated
  with check (public.owns_church(church_id) or public.is_admin());

drop policy if exists bookings_update_participants on public.booking_requests;
create policy bookings_update_participants on public.booking_requests
  for update to authenticated
  using (
    public.owns_church(church_id)
    or public.owns_musician(musician_id)
    or public.is_admin()
  )
  with check (
    public.owns_church(church_id)
    or public.owns_musician(musician_id)
    or public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews
  for select to authenticated
  using (visible_at <= now() or public.is_admin());

drop policy if exists reviews_insert_participant on public.reviews;
create policy reviews_insert_participant on public.reviews
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.booking_requests b
      where b.id = booking_id
        and (public.owns_musician(b.musician_id) or public.owns_church(b.church_id))
    )
  );

drop policy if exists reviews_admin_manage on public.reviews;
create policy reviews_admin_manage on public.reviews
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Notifications & push
-- ---------------------------------------------------------------------------
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists push_select_own on public.push_subscriptions;
create policy push_select_own on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists push_insert_own on public.push_subscriptions;
create policy push_insert_own on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists push_update_own on public.push_subscriptions;
create policy push_update_own on public.push_subscriptions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists push_delete_own on public.push_subscriptions;
create policy push_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Favorites (Premium benefit — trigger enforces plan, RLS enforces ownership)
-- ---------------------------------------------------------------------------
drop policy if exists favorites_select_own on public.favorites;
create policy favorites_select_own on public.favorites
  for select to authenticated
  using (public.owns_church(church_id) or public.is_admin());

drop policy if exists favorites_insert_own on public.favorites;
create policy favorites_insert_own on public.favorites
  for insert to authenticated
  with check (public.owns_church(church_id) or public.is_admin());

drop policy if exists favorites_delete_own on public.favorites;
create policy favorites_delete_own on public.favorites
  for delete to authenticated
  using (public.owns_church(church_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Vouchers: admin-only table; redemption goes through a hardened RPC.
-- ---------------------------------------------------------------------------
drop policy if exists vouchers_admin_select on public.vouchers;
create policy vouchers_admin_select on public.vouchers
  for select to authenticated using (public.is_admin());

drop policy if exists vouchers_admin_insert on public.vouchers;
create policy vouchers_admin_insert on public.vouchers
  for insert to authenticated with check (public.is_admin());

drop policy if exists vouchers_admin_update on public.vouchers;
create policy vouchers_admin_update on public.vouchers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists voucher_redemptions_admin_select on public.voucher_redemptions;
create policy voucher_redemptions_admin_select on public.voucher_redemptions
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Payments: participants can read; writes are service-role only.
-- ---------------------------------------------------------------------------
drop policy if exists payments_select_participants on public.payments;
create policy payments_select_participants on public.payments
  for select to authenticated
  using (
    exists (
      select 1
      from public.booking_requests b
      where b.id = booking_id
        and (
          public.owns_church(b.church_id)
          or public.owns_musician(b.musician_id)
          or public.is_admin()
        )
    )
  );

-- ---------------------------------------------------------------------------
-- Advertising
-- ---------------------------------------------------------------------------
drop policy if exists ads_public_read on public.advertisements;
create policy ads_public_read on public.advertisements
  for select to anon, authenticated
  using (
    active
    and starts_at <= now()
    and (ends_at is null or ends_at > now())
  );

drop policy if exists ads_admin_select on public.advertisements;
create policy ads_admin_select on public.advertisements
  for select to authenticated using (public.is_admin());

drop policy if exists ads_admin_write on public.advertisements;
create policy ads_admin_write on public.advertisements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- LGPD
-- ---------------------------------------------------------------------------
drop policy if exists lgpd_insert_own on public.lgpd_requests;
create policy lgpd_insert_own on public.lgpd_requests
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists lgpd_select_own on public.lgpd_requests;
create policy lgpd_select_own on public.lgpd_requests
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists lgpd_admin_update on public.lgpd_requests;
create policy lgpd_admin_update on public.lgpd_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Audit log: read-only for admins, writes only by security-definer functions.
-- ---------------------------------------------------------------------------
drop policy if exists audit_admin_read on public.audit_log;
create policy audit_admin_read on public.audit_log
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Grants (RLS still gates every row)
-- ---------------------------------------------------------------------------
revoke all on public.profiles from anon;
revoke all on public.musicians from anon;
revoke all on public.churches from anon;
revoke all on public.church_locations from anon;
revoke all on public.availability_slots from anon;
revoke all on public.booking_requests from anon;
revoke all on public.reviews from anon;
revoke all on public.notifications from anon;
revoke all on public.push_subscriptions from anon;
revoke all on public.favorites from anon;
revoke all on public.vouchers from anon;
revoke all on public.voucher_redemptions from anon;
revoke all on public.payments from anon;
revoke all on public.lgpd_requests from anon;
revoke all on public.audit_log from anon;
revoke all on public.advertisements from anon;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.musicians to authenticated;
grant select, insert, update, delete on public.churches to authenticated;
grant select, insert, update, delete on public.church_locations to authenticated;
grant select, insert, update, delete on public.availability_slots to authenticated;
grant select, insert, update on public.booking_requests to authenticated;
grant select, insert on public.reviews to authenticated;
grant select, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select on public.vouchers to authenticated;
grant select on public.voucher_redemptions to authenticated;
grant select on public.payments to authenticated;
grant select, insert on public.lgpd_requests to authenticated;
grant select on public.audit_log to authenticated;
grant select on public.advertisements to anon;
grant select, insert, update, delete on public.advertisements to authenticated;

commit;
