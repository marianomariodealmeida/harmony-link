-- Harmony Link · 001 · Core schema
-- PostgreSQL 15+ / Supabase
-- Naming: snake_case at rest; the frontend maps rows to camelCase at the edge.

begin;

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('musician', 'church');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_type as enum ('free', 'premium');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.availability_period as enum ('morning', 'afternoon', 'evening', 'fullday');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.availability_status as enum ('open', 'booked', 'blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.booking_status as enum ('pending', 'approved', 'declined', 'cancelled', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('not_required', 'pending', 'paid', 'refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.availability_tag as enum ('volunteer', 'fee');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.voucher_audience as enum ('musician', 'church', 'both');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.voucher_status as enum ('active', 'redeemed', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.review_author_role as enum ('musician', 'church');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum ('request', 'approval', 'reminder', 'review', 'payment', 'system', 'vip');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lgpd_request_type as enum ('export', 'delete', 'correction');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lgpd_request_status as enum ('processing', 'completed', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ad_placement as enum ('landing', 'dashboard', 'search');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  state text check (state is null or char_length(state) = 2),
  city text,
  roles public.app_role[] not null default '{}',
  plan public.plan_type not null default 'free',
  premium_until timestamptz,
  lgpd_consent_at timestamptz,
  sensitive_data_consent_at timestamptz,
  consent_version text not null default '2026-12-10',
  terms_accepted_at timestamptz,
  marketing_opt_in boolean not null default false,
  stripe_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_premium_dates check (plan = 'free' or premium_until is not null)
);

comment on column public.profiles.roles is
  'Perfis de produto. O papel de administrador vive apenas em auth.users.app_metadata.role e nunca nesta coluna.';
comment on column public.profiles.premium_until is
  'Fim do acesso Premium. A função expire_memberships() e as políticas de leitura consideram esta data.';

create index if not exists profiles_plan_idx on public.profiles (plan, premium_until);

-- ---------------------------------------------------------------------------
-- Musicians
-- ---------------------------------------------------------------------------
create table if not exists public.musicians (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  slug text not null unique,
  display_name text not null,
  photo_url text,
  instruments text[] not null default '{}',
  styles text[] not null default '{}',
  bio text not null default '' check (char_length(bio) <= 800),
  experience_years integer not null default 0 check (experience_years between 0 and 70),
  state text,
  city text,
  lat double precision,
  lng double precision,
  availability_tag public.availability_tag not null default 'volunteer',
  fee_min_cents integer not null default 0 check (fee_min_cents >= 0),
  fee_max_cents integer check (fee_max_cents is null or fee_max_cents >= fee_min_cents),
  rating numeric(3, 2) not null default 0 check (rating between 0 and 5),
  review_count integer not null default 0 check (review_count >= 0),
  views integer not null default 0,
  response_rate integer not null default 100 check (response_rate between 0 and 100),
  verified boolean not null default false,
  youtube_url text,
  instagram_url text,
  spotify_url text,
  video_urls text[] not null default '{}',
  stripe_account_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists musicians_search_idx
  on public.musicians using gin (instruments, styles);
create index if not exists musicians_city_idx on public.musicians (state, city);
create index if not exists musicians_rating_idx on public.musicians (rating desc, review_count desc);

-- ---------------------------------------------------------------------------
-- Churches + private location (data minimisation: public profile has no address)
-- ---------------------------------------------------------------------------
create table if not exists public.churches (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null,
  denomination text not null default 'Não denominacional',
  unit text not null default '',
  neighborhood text not null default '',
  state text,
  city text,
  lat double precision,
  lng double precision,
  photo_url text,
  service_times jsonb not null default '[]'::jsonb,
  description text not null default '' check (char_length(description) <= 600),
  rating numeric(3, 2) not null default 0 check (rating between 0 and 5),
  review_count integer not null default 0,
  verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists churches_city_idx on public.churches (state, city);

create table if not exists public.church_locations (
  church_id uuid primary key references public.churches(id) on delete cascade,
  address text not null default '',
  complement text not null default '',
  postal_code text,
  -- More precise coordinates are private and only used for internal routing.
  precise_lat double precision,
  precise_lng double precision,
  updated_at timestamptz not null default now()
);

comment on table public.church_locations is
  'Endereço e coordenadas precisas ficam separados do diretório público. Acesso: a própria igreja, administradores e músicos com convite confirmado.';

-- ---------------------------------------------------------------------------
-- Availability
-- ---------------------------------------------------------------------------
create table if not exists public.availability_slots (
  id uuid primary key default extensions.gen_random_uuid(),
  musician_id uuid not null references public.musicians(id) on delete cascade,
  date date not null,
  period public.availability_period not null,
  status public.availability_status not null default 'open',
  created_at timestamptz not null default now(),
  unique (musician_id, date, period)
);

create index if not exists availability_date_idx
  on public.availability_slots (date, period, status);

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create table if not exists public.booking_requests (
  id uuid primary key default extensions.gen_random_uuid(),
  batch_id uuid,
  church_id uuid not null references public.churches(id) on delete restrict,
  musician_id uuid not null references public.musicians(id) on delete restrict,
  date date not null,
  period public.availability_period not null,
  event_starts_at timestamptz not null,
  status public.booking_status not null default 'pending',
  message text not null check (char_length(message) between 10 and 500),
  response_message text check (response_message is null or char_length(response_message) <= 300),
  fee_cents integer not null default 0 check (fee_cents >= 0),
  platform_fee_cents integer not null default 0 check (platform_fee_cents >= 0),
  payment_status public.payment_status not null default 'not_required',
  location_label text not null default '',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 300),
  reminder_sent_at timestamptz,
  review_notice_sent_at timestamptz
);

create index if not exists booking_church_idx on public.booking_requests (church_id, status, date);
create index if not exists booking_musician_idx on public.booking_requests (musician_id, status, date);
create index if not exists booking_event_idx on public.booking_requests (event_starts_at);

-- ---------------------------------------------------------------------------
-- Reviews (mutual, optional, released 12h after the event)
-- ---------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default extensions.gen_random_uuid(),
  booking_id uuid not null references public.booking_requests(id) on delete cascade,
  author_id uuid not null,
  author_role public.review_author_role not null,
  target_id uuid not null,
  target_role public.review_author_role not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 200),
  visible_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (booking_id, author_id),
  check (author_role <> target_role)
);

create index if not exists reviews_target_idx on public.reviews (target_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Notifications & push subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  email_sent_at timestamptz,
  push_sent_at timestamptz,
  delivery_attempts integer not null default 0,
  delivery_error text,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, read_at, created_at desc);
create index if not exists notifications_pending_idx
  on public.notifications (email_sent_at, push_sent_at) where email_sent_at is null or push_sent_at is null;

create table if not exists public.push_subscriptions (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists push_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Favorites
-- ---------------------------------------------------------------------------
create table if not exists public.favorites (
  church_id uuid not null references public.churches(id) on delete cascade,
  musician_id uuid not null references public.musicians(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (church_id, musician_id)
);

-- ---------------------------------------------------------------------------
-- Vouchers (complimentary Premium access, 3 months)
-- ---------------------------------------------------------------------------
create table if not exists public.vouchers (
  id uuid primary key default extensions.gen_random_uuid(),
  code text not null unique,
  audience public.voucher_audience not null default 'both',
  status public.voucher_status not null default 'active',
  months integer not null default 3 check (months between 1 and 12),
  campaign text not null default '',
  notes text check (notes is null or char_length(notes) <= 300),
  created_by uuid references public.profiles(id) on delete set null,
  redeemed_by uuid references public.profiles(id) on delete set null,
  redeemed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists vouchers_status_idx on public.vouchers (status, expires_at);
create index if not exists vouchers_redeemed_idx on public.vouchers (redeemed_by);

create table if not exists public.voucher_redemptions (
  id uuid primary key default extensions.gen_random_uuid(),
  voucher_id uuid not null references public.vouchers(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  previous_plan public.plan_type not null,
  previous_premium_until timestamptz,
  new_premium_until timestamptz not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default extensions.gen_random_uuid(),
  booking_id uuid not null unique references public.booking_requests(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  platform_fee_cents integer not null check (platform_fee_cents >= 0),
  musician_net_cents integer not null check (musician_net_cents >= 0),
  gateway text not null default 'stripe',
  gateway_payment_id text unique,
  transfer_id text unique,
  status public.payment_status not null default 'pending',
  paid_at timestamptz,
  refunded_at timestamptz,
  released_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_status_idx on public.payments (status, created_at desc);

-- ---------------------------------------------------------------------------
-- Advertising (B2B native placements)
-- ---------------------------------------------------------------------------
create table if not exists public.advertisements (
  id uuid primary key default extensions.gen_random_uuid(),
  sponsor text not null,
  title text not null,
  description text not null,
  cta text not null default 'Saiba mais',
  href text not null,
  image_url text,
  placement public.ad_placement not null default 'landing',
  tone text not null default 'cream',
  monthly_value_cents integer not null default 0,
  active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists ads_active_idx on public.advertisements (active, placement, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- LGPD
-- ---------------------------------------------------------------------------
create table if not exists public.lgpd_requests (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.lgpd_request_type not null,
  status public.lgpd_request_status not null default 'processing',
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  notes text
);

create index if not exists lgpd_user_idx on public.lgpd_requests (user_id, requested_at desc);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_created_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Generic updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'musicians', 'churches', 'church_locations', 'payments']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end $$;

commit;
