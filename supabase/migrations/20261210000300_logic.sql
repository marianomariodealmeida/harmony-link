-- Harmony Link · 003 · Domain rules, triggers and hardened RPCs
-- All business invariants live in the database, not only in the browser.

begin;

-- ---------------------------------------------------------------------------
-- Notifications helper (never exposed directly to clients)
-- ---------------------------------------------------------------------------
create or replace function public.create_notification(
  p_user_id uuid,
  p_type public.notification_type,
  p_title text,
  p_body text,
  p_href text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    return;
  end if;
  insert into public.notifications (user_id, type, title, body, href)
  values (p_user_id, p_type, p_title, left(p_body, 500), p_href);
end;
$$;

revoke all on function public.create_notification(uuid, public.notification_type, text, text, text) from public;

-- ---------------------------------------------------------------------------
-- New auth user -> profile + initial marketplace profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roles public.app_role[];
  v_name text;
  v_state text;
  v_city text;
  v_consent timestamptz;
begin
  select coalesce(
    array_agg(role_name::public.app_role) filter (where role_name in ('musician', 'church')),
    '{}'::public.app_role[]
  )
  into v_roles
  from jsonb_array_elements_text(
    coalesce(new.raw_user_meta_data -> 'roles', '[]'::jsonb)
  ) as role_name;

  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'integrante'), '@', 1)
  );
  v_state := upper(nullif(trim(new.raw_user_meta_data ->> 'state'), ''));
  v_city := nullif(trim(new.raw_user_meta_data ->> 'city'), '');
  v_consent := case
    when coalesce((new.raw_user_meta_data ->> 'lgpd_consent')::boolean, false) then now()
    else null
  end;

  if v_consent is null then
    raise exception 'É necessário aceitar a Política de Privacidade e consentir com o tratamento de dados para criar a conta.'
      using errcode = 'check_violation';
  end if;

  insert into public.profiles (
    id, email, full_name, state, city, roles, lgpd_consent_at,
    sensitive_data_consent_at, consent_version, terms_accepted_at, marketing_opt_in
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_name,
    v_state,
    v_city,
    v_roles,
    v_consent,
    v_consent,
    coalesce(nullif(new.raw_user_meta_data ->> 'consent_version', ''), '2026-12-10'),
    v_consent,
    coalesce((new.raw_user_meta_data ->> 'marketing_opt_in')::boolean, false)
  )
  on conflict (id) do nothing;

  if 'musician' = any(v_roles) then
    insert into public.musicians (user_id, slug, display_name, state, city)
    values (
      new.id,
      'perfil-' || replace(new.id::text, '-', ''),
      v_name,
      v_state,
      v_city
    )
    on conflict (user_id) do nothing;
  end if;

  if 'church' = any(v_roles) then
    insert into public.churches (user_id, name, state, city)
    values (
      new.id,
      v_name,
      v_state,
      v_city
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Immutable / privileged fields
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;

  -- The client may edit their identity and preferences, but never their plan,
  -- roles, consent record or billing identifiers.
  new.email := old.email;
  new.roles := old.roles;
  new.plan := old.plan;
  new.premium_until := old.premium_until;
  new.lgpd_consent_at := old.lgpd_consent_at;
  new.sensitive_data_consent_at := old.sensitive_data_consent_at;
  new.consent_version := old.consent_version;
  new.terms_accepted_at := old.terms_accepted_at;
  new.stripe_customer_id := old.stripe_customer_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

create or replace function public.protect_musician_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;

  new.user_id := old.user_id;
  new.slug := old.slug;
  new.verified := old.verified;
  new.rating := old.rating;
  new.review_count := old.review_count;
  new.views := old.views;
  new.stripe_account_id := old.stripe_account_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_musician_fields on public.musicians;
create trigger protect_musician_fields
  before update on public.musicians
  for each row execute function public.protect_musician_fields();

create or replace function public.protect_church_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;

  new.user_id := old.user_id;
  new.verified := old.verified;
  new.rating := old.rating;
  new.review_count := old.review_count;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_church_fields on public.churches;
create trigger protect_church_fields
  before update on public.churches
  for each row execute function public.protect_church_fields();

-- ---------------------------------------------------------------------------
-- Availability integrity
-- ---------------------------------------------------------------------------
create or replace function public.guard_availability()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'booked' and not public.is_trusted_context() then
      raise exception 'Não é possível excluir um turno reservado.'
        using errcode = 'check_violation';
    end if;
    return old;
  end if;

  if public.is_trusted_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'open';
    if new.date < current_date then
      raise exception 'Não é possível abrir datas passadas.'
        using errcode = 'check_violation';
    end if;
    return new;
  end if;

  new.musician_id := old.musician_id;
  new.date := old.date;
  new.period := old.period;
  if old.status = 'booked' then
    raise exception 'Este turno já faz parte de um evento confirmado.'
      using errcode = 'check_violation';
  end if;
  if new.status not in ('open', 'blocked') then
    new.status := old.status;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_availability on public.availability_slots;
create trigger guard_availability
  before insert or update or delete on public.availability_slots
  for each row execute function public.guard_availability();

-- ---------------------------------------------------------------------------
-- Bookings: validation, state machine and notifications
-- ---------------------------------------------------------------------------
create or replace function public.booking_period_time(p_period public.availability_period)
returns time
language sql
immutable
set search_path = ''
as $$
  select case p_period
    when 'morning' then time '09:00'
    when 'afternoon' then time '15:00'
    when 'evening' then time '19:00'
    else time '09:00'
  end;
$$;

create or replace function public.guard_booking_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trusted boolean;
  v_fee integer;
  v_tag public.availability_tag;
  v_church_name text;
  v_city text;
  v_neighborhood text;
  v_same_owner boolean;
begin
  v_trusted := public.is_trusted_context();

  -- Timezone: events are interpreted in Brazilian Eastern Time (UTC-3).
  new.event_starts_at := (new.date + public.booking_period_time(new.period))
    at time zone 'America/Sao_Paulo';

  if new.event_starts_at <= now() then
    raise exception 'O evento precisa estar no futuro.'
      using errcode = 'check_violation';
  end if;

  if not v_trusted then
    if not public.owns_church(new.church_id) then
      raise exception 'Você só pode enviar convites pela sua própria igreja.'
        using errcode = 'insufficient_privilege';
    end if;
    new.status := 'pending';
    new.responded_at := null;
    new.cancelled_at := null;
    new.cancel_reason := null;
    new.reminder_sent_at := null;
    new.review_notice_sent_at := null;
  end if;

  select m.availability_tag, m.fee_min_cents
  into v_tag, v_fee
  from public.musicians m
  where m.id = new.musician_id and m.is_active;

  if not found then
    raise exception 'Músico indisponível.'
      using errcode = 'no_data_found';
  end if;

  select exists (
    select 1
    from public.churches c
    join public.musicians m on m.user_id = c.user_id
    where c.id = new.church_id and m.id = new.musician_id
  ) into v_same_owner;

  if v_same_owner then
    raise exception 'Não é possível convidar um perfil da mesma conta.'
      using errcode = 'check_violation';
  end if;

  if not exists (
    select 1
    from public.availability_slots s
    where s.musician_id = new.musician_id
      and s.date = new.date
      and s.status = 'open'
      and (
        s.period = new.period
        or s.period = 'fullday'
        or new.period = 'fullday'
      )
  ) then
    raise exception 'O músico não está disponível neste turno.'
      using errcode = 'check_violation';
  end if;

  -- Never trust amounts sent by the browser.
  new.fee_cents := case when v_tag = 'fee' then v_fee else 0 end;
  new.platform_fee_cents := round(new.fee_cents * 0.08)::integer;
  new.payment_status := case when new.fee_cents > 0 then 'pending' else 'not_required' end;

  select c.name, c.city, c.neighborhood
  into v_church_name, v_city, v_neighborhood
  from public.churches c
  where c.id = new.church_id;

  new.location_label := concat_ws(' · ', v_church_name, nullif(concat_ws(', ', v_neighborhood, v_city), ''));
  new.created_at := coalesce(new.created_at, now());
  return new;
end;
$$;

drop trigger if exists guard_booking_insert on public.booking_requests;
create trigger guard_booking_insert
  before insert on public.booking_requests
  for each row execute function public.guard_booking_insert();

create or replace function public.guard_booking_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trusted boolean;
  v_is_musician boolean;
  v_is_church boolean;
begin
  v_trusted := public.is_trusted_context();
  v_is_musician := public.owns_musician(old.musician_id);
  v_is_church := public.owns_church(old.church_id);

  if not v_trusted and not v_is_musician and not v_is_church then
    raise exception 'Você não participa deste evento.'
      using errcode = 'insufficient_privilege';
  end if;

  if old.status in ('declined', 'cancelled', 'completed') and not v_trusted then
    raise exception 'Este evento já foi encerrado e não pode ser alterado.'
      using errcode = 'check_violation';
  end if;

  if not v_trusted then
    -- Immutable booking facts.
    new.church_id := old.church_id;
    new.musician_id := old.musician_id;
    new.date := old.date;
    new.period := old.period;
    new.event_starts_at := old.event_starts_at;
    new.fee_cents := old.fee_cents;
    new.platform_fee_cents := old.platform_fee_cents;
    new.payment_status := old.payment_status;
    new.batch_id := old.batch_id;

    if v_is_musician then
      if new.status = 'approved' and old.status = 'pending' then
        null;
      elsif new.status = 'declined' and old.status = 'pending' then
        null;
      elsif new.status = 'cancelled' and old.status = 'approved' then
        if now() > old.event_starts_at - interval '48 hours' then
          raise exception 'O prazo de cancelamento de 48 horas já encerrou.'
            using errcode = 'check_violation';
        end if;
      else
        raise exception 'Transição de status não permitida para o músico.'
          using errcode = 'check_violation';
      end if;
    elsif v_is_church then
      if new.status in ('approved', 'declined') then
        raise exception 'Somente o músico pode aprovar ou recusar um convite.'
          using errcode = 'insufficient_privilege';
      end if;
      if new.status = 'cancelled' and old.status in ('pending', 'approved') then
        null;
      elsif new.status = old.status and old.status = 'pending' then
        null;
      else
        raise exception 'Transição de status não permitida para a igreja.'
          using errcode = 'check_violation';
      end if;
    end if;
  end if;

  if new.status = 'approved' and old.status <> 'approved' then
    if new.event_starts_at <= now() then
      raise exception 'Não é possível aprovar um evento passado.'
        using errcode = 'check_violation';
    end if;

    -- Prevents double-booking when two churches send requests for the same slot
    -- and both musicians approve. The slot becomes booked after the first accept.
    if not exists (
      select 1
      from public.availability_slots s
      where s.musician_id = new.musician_id
        and s.date = new.date
        and s.status = 'open'
        and (
          s.period = new.period
          or s.period = 'fullday'
          or new.period = 'fullday'
        )
    ) then
      raise exception 'Este horário não está mais disponível.'
        using errcode = 'check_violation';
    end if;

    new.responded_at := now();
  elsif new.status in ('declined', 'cancelled') and old.status <> new.status then
    new.responded_at := coalesce(old.responded_at, now());
    new.cancelled_at := case when new.status = 'cancelled' then now() else old.cancelled_at end;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_booking_update on public.booking_requests;
create trigger guard_booking_update
  before update on public.booking_requests
  for each row execute function public.guard_booking_update();

create or replace function public.after_booking_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_musician_user uuid;
  v_church_user uuid;
begin
  select user_id into v_musician_user from public.musicians where id = new.musician_id;
  select user_id into v_church_user from public.churches where id = new.church_id;

  if tg_op = 'INSERT' then
    perform public.create_notification(
      v_musician_user,
      'request',
      'Nova solicitação de agenda',
      'Uma igreja quer sua música em ' || to_char(new.date, 'DD/MM/YYYY') || '.',
      '/app/musico/solicitacoes'
    );
    return new;
  end if;

  if new.status = 'approved' and old.status = 'pending' then
    update public.availability_slots
    set status = 'booked'
    where musician_id = new.musician_id
      and date = new.date
      and status = 'open'
      and (
        period = new.period
        or period = 'fullday'
        or new.period = 'fullday'
      );

    perform public.create_notification(
      v_church_user,
      'approval',
      'Sua solicitação foi aceita',
      'O músico confirmou presença. A agenda já está sincronizada.',
      '/app/igreja/solicitacoes'
    );
  elsif new.status = 'declined' and old.status = 'pending' then
    perform public.create_notification(
      v_church_user,
      'request',
      'Solicitação recusada',
      'O músico respondeu ao seu convite. Veja a mensagem no painel.',
      '/app/igreja/solicitacoes'
    );
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    if public.owns_musician(new.musician_id) then
      perform public.create_notification(
        v_church_user,
        'request',
        'Evento cancelado pelo músico',
        'A igreja foi notificada imediatamente. Veja os detalhes no painel.',
        '/app/igreja/solicitacoes'
      );
    else
      perform public.create_notification(
        v_musician_user,
        'request',
        'Um evento foi cancelado',
        'A igreja cancelou o encontro. Veja os detalhes no painel.',
        '/app/musico/solicitacoes'
      );
    end if;

    update public.availability_slots
    set status = 'open'
    where musician_id = new.musician_id
      and date = new.date
      and status = 'booked'
      and not exists (
        select 1 from public.booking_requests b
        where b.musician_id = new.musician_id
          and b.date = new.date
          and b.status = 'approved'
          and b.id <> new.id
          and (
            b.period = new.period
            or b.period = 'fullday'
            or new.period = 'fullday'
          )
      );
  end if;

  return new;
end;
$$;

drop trigger if exists after_booking_change on public.booking_requests;
create trigger after_booking_change
  after insert or update of status on public.booking_requests
  for each row execute function public.after_booking_change();

-- ---------------------------------------------------------------------------
-- Reviews: mutual, optional, only 12h after the event
-- ---------------------------------------------------------------------------
create or replace function public.validate_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.booking_requests%rowtype;
  v_is_musician boolean;
  v_is_church boolean;
  v_target_user uuid;
begin
  select * into v_booking
  from public.booking_requests
  where id = new.booking_id;

  if not found then
    raise exception 'Evento não encontrado.' using errcode = 'no_data_found';
  end if;

  v_is_musician := public.owns_musician(v_booking.musician_id);
  v_is_church := public.owns_church(v_booking.church_id);

  if not v_is_musician and not v_is_church then
    raise exception 'Você não participa deste encontro.'
      using errcode = 'insufficient_privilege';
  end if;

  if v_booking.status <> 'completed' then
    raise exception 'A avaliação só é liberada após a realização do evento.'
      using errcode = 'check_violation';
  end if;

  if now() < v_booking.event_starts_at + interval '12 hours' then
    raise exception 'As avaliações são liberadas 12 horas após o horário do evento.'
      using errcode = 'check_violation';
  end if;

  if char_length(coalesce(new.comment, '')) > 200 then
    raise exception 'O comentário deve ter até 200 caracteres.'
      using errcode = 'check_violation';
  end if;

  if v_is_musician then
    new.author_id := v_booking.musician_id;
    new.author_role := 'musician';
    new.target_id := v_booking.church_id;
    new.target_role := 'church';
    select user_id into v_target_user from public.churches where id = v_booking.church_id;
  else
    new.author_id := v_booking.church_id;
    new.author_role := 'church';
    new.target_id := v_booking.musician_id;
    new.target_role := 'musician';
    select user_id into v_target_user from public.musicians where id = v_booking.musician_id;
  end if;

  new.visible_at := now();
  new.created_at := now();

  perform public.create_notification(
    v_target_user,
    'review',
    'Você recebeu uma nova avaliação',
    new.rating || ' estrelas · sua reputação foi atualizada.',
    null
  );
  return new;
end;
$$;

drop trigger if exists validate_review on public.reviews;
create trigger validate_review
  before insert on public.reviews
  for each row execute function public.validate_review();

create or replace function public.update_rating_aggregates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_role = 'musician' then
    update public.musicians
    set
      review_count = review_count + 1,
      rating = round(((rating * review_count) + new.rating) / (review_count + 1), 2)
    where id = new.target_id;
  else
    update public.churches
    set
      review_count = review_count + 1,
      rating = round(((rating * review_count) + new.rating) / (review_count + 1), 2)
    where id = new.target_id;
  end if;
  return new;
end;
$$;

drop trigger if exists update_rating_aggregates on public.reviews;
create trigger update_rating_aggregates
  after insert on public.reviews
  for each row execute function public.update_rating_aggregates();

-- ---------------------------------------------------------------------------
-- Favorites are a Premium feature
-- ---------------------------------------------------------------------------
create or replace function public.guard_favorite_insert()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;

  if not public.is_premium() then
    raise exception 'Favoritos ilimitados fazem parte do plano Igreja Premium.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_favorite_insert on public.favorites;
create trigger guard_favorite_insert
  before insert on public.favorites
  for each row execute function public.guard_favorite_insert();

-- ---------------------------------------------------------------------------
-- Notifications are read-only for clients (only read_at may change)
-- ---------------------------------------------------------------------------
create or replace function public.protect_notification_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;

  new.user_id := old.user_id;
  new.type := old.type;
  new.title := old.title;
  new.body := old.body;
  new.href := old.href;
  new.email_sent_at := old.email_sent_at;
  new.push_sent_at := old.push_sent_at;
  new.delivery_attempts := old.delivery_attempts;
  new.delivery_error := old.delivery_error;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_notification_fields on public.notifications;
create trigger protect_notification_fields
  before update on public.notifications
  for each row execute function public.protect_notification_fields();

-- ---------------------------------------------------------------------------
-- Add a second product profile to an existing account
-- ---------------------------------------------------------------------------
create or replace function public.add_role_profile(p_role public.app_role)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_user is null then
    raise exception 'Autenticação necessária.' using errcode = 'insufficient_privilege';
  end if;

  -- This is the only user-facing path that may append a product role.
  perform set_config('harmony.bypass_guards', 'on', true);

  update public.profiles
  set roles = (
    select array_agg(distinct r)
    from unnest(roles || p_role) as r
  )
  where id = v_user
  returning * into v_profile;

  if p_role = 'musician' then
    insert into public.musicians (user_id, slug, display_name, state, city)
    values (
      v_user,
      'perfil-' || replace(v_user::text, '-', ''),
      v_profile.full_name,
      v_profile.state,
      v_profile.city
    )
    on conflict (user_id) do nothing;
  else
    insert into public.churches (user_id, name, state, city)
    values (
      v_user,
      coalesce(nullif(v_profile.full_name, ''), 'Minha igreja'),
      v_profile.state,
      v_profile.city
    )
    on conflict (user_id) do nothing;
  end if;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_user, 'role_profile.created', 'profile', v_user::text);

  perform set_config('harmony.bypass_guards', 'off', true);

  return jsonb_build_object('roles', v_profile.roles);
end;
$$;

revoke all on function public.add_role_profile(public.app_role) from public;
grant execute on function public.add_role_profile(public.app_role) to authenticated;

-- ---------------------------------------------------------------------------
-- Vouchers: 3 months of Premium, single use, audience-aware
-- ---------------------------------------------------------------------------
create or replace function public.admin_generate_vouchers(
  p_quantity integer,
  p_audience public.voucher_audience default 'both',
  p_campaign text default '',
  p_notes text default null,
  p_expires_in_days integer default 60
)
returns setof public.vouchers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_i integer;
  v_code text;
  v_voucher public.vouchers%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Acesso restrito à administração.'
      using errcode = 'insufficient_privilege';
  end if;

  v_count := least(greatest(coalesce(p_quantity, 1), 1), 100);

  for v_i in 1..v_count loop
    loop
      v_code := 'HARMONY-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 5));
      exit when not exists (select 1 from public.vouchers where code = v_code);
    end loop;

    insert into public.vouchers (
      code, audience, status, months, campaign, notes, created_by, expires_at
    )
    values (
      v_code,
      p_audience,
      'active',
      3,
      coalesce(p_campaign, ''),
      p_notes,
      auth.uid(),
      now() + make_interval(days => greatest(coalesce(p_expires_in_days, 60), 1))
    )
    returning * into v_voucher;

    return next v_voucher;
  end loop;

  insert into public.audit_log (actor_id, action, entity, metadata)
  values (
    auth.uid(),
    'vouchers.generated',
    'voucher',
    jsonb_build_object('quantity', v_count, 'audience', p_audience, 'campaign', p_campaign)
  );

  return;
end;
$$;

revoke all on function public.admin_generate_vouchers(integer, public.voucher_audience, text, text, integer) from public;
grant execute on function public.admin_generate_vouchers(integer, public.voucher_audience, text, text, integer) to authenticated;

create or replace function public.redeem_voucher(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_voucher public.vouchers%rowtype;
  v_base timestamptz;
  v_new_until timestamptz;
begin
  if v_user is null then
    raise exception 'Entre para resgatar um voucher.'
      using errcode = 'insufficient_privilege';
  end if;

  select * into v_voucher
  from public.vouchers
  where upper(code) = upper(trim(p_code))
  for update;

  if not found then
    raise exception 'Voucher não encontrado. Confira o código.'
      using errcode = 'no_data_found';
  end if;

  if v_voucher.status = 'redeemed' then
    raise exception 'Este voucher já foi resgatado.' using errcode = 'check_violation';
  end if;

  if v_voucher.status = 'expired'
     or (v_voucher.expires_at is not null and v_voucher.expires_at <= now()) then
    raise exception 'Este voucher expirou.' using errcode = 'check_violation';
  end if;

  select * into v_profile from public.profiles where id = v_user for update;

  if v_voucher.audience = 'musician' and not ('musician' = any(v_profile.roles)) then
    raise exception 'Este voucher é válido apenas para músicos.'
      using errcode = 'check_violation';
  end if;

  if v_voucher.audience = 'church' and not ('church' = any(v_profile.roles)) then
    raise exception 'Este voucher é válido apenas para igrejas.'
      using errcode = 'check_violation';
  end if;

  v_base := greatest(now(), coalesce(v_profile.premium_until, now()));
  v_new_until := v_base + make_interval(months => v_voucher.months);

  -- Only this audited RPC may change the plan outside the service role.
  perform set_config('harmony.bypass_guards', 'on', true);

  update public.profiles
  set plan = 'premium', premium_until = v_new_until
  where id = v_user;

  perform set_config('harmony.bypass_guards', 'off', true);

  update public.vouchers
  set status = 'redeemed', redeemed_by = v_user, redeemed_at = now()
  where id = v_voucher.id;

  insert into public.voucher_redemptions (
    voucher_id, user_id, previous_plan, previous_premium_until, new_premium_until
  )
  values (
    v_voucher.id, v_user, v_profile.plan, v_profile.premium_until, v_new_until
  );

  insert into public.audit_log (actor_id, action, entity, entity_id, metadata)
  values (
    v_user,
    'voucher.redeemed',
    'voucher',
    v_voucher.id::text,
    jsonb_build_object('code', v_voucher.code, 'months', v_voucher.months)
  );

  perform public.create_notification(
    v_user,
    'system',
    'Seu Premium está ativo',
    'O voucher ' || v_voucher.code || ' liberou ' || v_voucher.months || ' meses de acesso Premium.',
    null
  );

  return jsonb_build_object(
    'voucher', to_jsonb(v_voucher),
    'premiumUntil', v_new_until
  );
end;
$$;

revoke all on function public.redeem_voucher(text) from public;
grant execute on function public.redeem_voucher(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Maintenance functions (cron / service role)
-- ---------------------------------------------------------------------------
create or replace function public.expire_memberships()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_memberships integer;
  v_vouchers integer;
begin
  update public.profiles
  set plan = 'free'
  where plan = 'premium' and premium_until is not null and premium_until <= now();
  get diagnostics v_memberships = row_count;

  update public.vouchers
  set status = 'expired'
  where status = 'active' and expires_at is not null and expires_at <= now();
  get diagnostics v_vouchers = row_count;

  return jsonb_build_object('membershipsExpired', v_memberships, 'vouchersExpired', v_vouchers);
end;
$$;

create or replace function public.process_event_lifecycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_completed integer := 0;
  v_reminders integer := 0;
  v_review_notices integer := 0;
  v_record record;
begin
  update public.booking_requests
  set status = 'completed'
  where status = 'approved'
    and event_starts_at + interval '2 hours' <= now();
  get diagnostics v_completed = row_count;

  for v_record in
    select b.*, m.user_id as musician_user, c.user_id as church_user
    from public.booking_requests b
    join public.musicians m on m.id = b.musician_id
    join public.churches c on c.id = b.church_id
    where b.status = 'approved'
      and b.reminder_sent_at is null
      and b.event_starts_at between now() and now() + interval '24 hours'
  loop
    perform public.create_notification(
      v_record.musician_user, 'reminder',
      'Seu próximo encontro',
      'Você toca em breve. Confira o local e o horário do ensaio.',
      '/app/musico'
    );
    perform public.create_notification(
      v_record.church_user, 'reminder',
      'Encontro se aproximando',
      'Seu evento acontece nas próximas 24 horas.',
      '/app/igreja'
    );
    update public.booking_requests set reminder_sent_at = now() where id = v_record.id;
    v_reminders := v_reminders + 1;
  end loop;

  for v_record in
    select b.*, m.user_id as musician_user, c.user_id as church_user
    from public.booking_requests b
    join public.musicians m on m.id = b.musician_id
    join public.churches c on c.id = b.church_id
    where b.status = 'completed'
      and b.review_notice_sent_at is null
      and b.event_starts_at + interval '12 hours' <= now()
  loop
    perform public.create_notification(
      v_record.musician_user, 'review',
      'A avaliação está liberada',
      'Como foi o encontro? Sua avaliação é opcional e ajuda a comunidade.',
      '/app/musico/solicitacoes'
    );
    perform public.create_notification(
      v_record.church_user, 'review',
      'Avalie seu último encontro',
      'A janela de avaliação está aberta pelos próximos dias.',
      '/app/igreja/solicitacoes'
    );
    update public.booking_requests set review_notice_sent_at = now() where id = v_record.id;
    v_review_notices := v_review_notices + 1;
  end loop;

  return jsonb_build_object(
    'completed', v_completed,
    'reminders', v_reminders,
    'reviewNotices', v_review_notices
  );
end;
$$;

revoke all on function public.expire_memberships() from public;
revoke all on function public.process_event_lifecycle() from public;
revoke all on function public.process_event_lifecycle() from authenticated;
revoke all on function public.expire_memberships() from authenticated;
grant execute on function public.expire_memberships() to service_role;
grant execute on function public.process_event_lifecycle() to service_role;

-- ---------------------------------------------------------------------------
-- LGPD: export and deletion request
-- ---------------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'Autenticação necessária.' using errcode = 'insufficient_privilege';
  end if;

  select jsonb_build_object(
    'exportedAt', now(),
    'profile', (select to_jsonb(p) - 'stripe_customer_id' from public.profiles p where p.id = v_user),
    'musician', (select to_jsonb(m) - 'stripe_account_id' from public.musicians m where m.user_id = v_user),
    'church', (select to_jsonb(c) from public.churches c where c.user_id = v_user),
    'churchLocation', (
      select to_jsonb(l)
      from public.church_locations l
      join public.churches c on c.id = l.church_id
      where c.user_id = v_user
    ),
    'availability', coalesce((
      select jsonb_agg(to_jsonb(s))
      from public.availability_slots s
      join public.musicians m on m.id = s.musician_id
      where m.user_id = v_user
    ), '[]'::jsonb),
    'bookings', coalesce((
      select jsonb_agg(to_jsonb(b))
      from public.booking_requests b
      left join public.musicians m on m.id = b.musician_id
      left join public.churches c on c.id = b.church_id
      where m.user_id = v_user or c.user_id = v_user
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(to_jsonb(r))
      from public.reviews r
      left join public.musicians m on m.id = r.author_id
      left join public.churches c on c.id = r.author_id
      where m.user_id = v_user or c.user_id = v_user or r.target_id in (
        select id from public.musicians where user_id = v_user
        union
        select id from public.churches where user_id = v_user
      )
    ), '[]'::jsonb),
    'notifications', coalesce((
      select jsonb_agg(to_jsonb(n))
      from public.notifications n where n.user_id = v_user
    ), '[]'::jsonb),
    'privacyRequests', coalesce((
      select jsonb_agg(to_jsonb(l))
      from public.lgpd_requests l where l.user_id = v_user
    ), '[]'::jsonb),
    'note', 'Exportação de dados pessoais conforme o art. 18 da LGPD.'
  ) into v_result;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_user, 'lgpd.exported', 'profile', v_user::text);

  return v_result;
end;
$$;

revoke all on function public.export_my_data() from public;
grant execute on function public.export_my_data() to authenticated;

create or replace function public.request_account_deletion()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception 'Autenticação necessária.' using errcode = 'insufficient_privilege';
  end if;

  if exists (
    select 1 from public.lgpd_requests
    where user_id = v_user and type = 'delete' and status = 'processing'
  ) then
    raise exception 'Você já possui uma solicitação de exclusão em andamento.'
      using errcode = 'check_violation';
  end if;

  insert into public.lgpd_requests (user_id, type)
  values (v_user, 'delete')
  returning id into v_id;

  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (v_user, 'lgpd.deletion_requested', 'profile', v_user::text);

  return v_id;
end;
$$;

revoke all on function public.request_account_deletion() from public;
grant execute on function public.request_account_deletion() to authenticated;

commit;
