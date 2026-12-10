-- Harmony Link · 004 · Storage buckets, ownership policies and initial B2B inventory
begin;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('church-photos', 'church-photos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('portfolio', 'portfolio', false, 52428800, array['image/jpeg', 'image/png', 'video/mp4', 'video/webm'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Avatars: public read, owner-only writes under <user_id>/...
drop policy if exists "avatars are publicly readable" on storage.objects;
create policy "avatars are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "users upload their own avatar" on storage.objects;
create policy "users upload their own avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "users update their own avatar" on storage.objects;
create policy "users update their own avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Church photos: public read, owner-only writes.
drop policy if exists "church photos are publicly readable" on storage.objects;
create policy "church photos are publicly readable"
  on storage.objects for select
  using (bucket_id = 'church-photos');

drop policy if exists "owners upload church photos" on storage.objects;
create policy "owners upload church photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'church-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owners update church photos" on storage.objects;
create policy "owners update church photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'church-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'church-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Portfolio: authenticated read, owner-only writes. No public access by default.
drop policy if exists "authenticated read portfolio" on storage.objects;
create policy "authenticated read portfolio"
  on storage.objects for select to authenticated
  using (bucket_id = 'portfolio');

drop policy if exists "owners upload portfolio" on storage.objects;
create policy "owners upload portfolio"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'portfolio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owners update portfolio" on storage.objects;
create policy "owners update portfolio"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'portfolio'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'portfolio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owners delete portfolio" on storage.objects;
create policy "owners delete portfolio"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'portfolio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Shared delete policy for public image buckets.
drop policy if exists "owners delete their images" on storage.objects;
create policy "owners delete their images"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('avatars', 'church-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------------
-- B2B advertising inventory (samples; replace href with real partner URLs)
-- ---------------------------------------------------------------------------
insert into public.advertisements (
  id, sponsor, title, description, cta, href, placement, tone, monthly_value_cents, active, ends_at
)
values
  (
    'd2f7ad26-7c73-4d3f-8df2-87e6f6f4a101',
    'Casa da Música',
    'Seu próximo timbre começa aqui',
    'Instrumentos e equipamentos com curadoria para músicos de igreja. 10% off com o cupom HARMONY.',
    'Conhecer a loja',
    'https://example.com/casa-da-musica',
    'landing',
    'navy',
    85000,
    true,
    now() + interval '12 months'
  ),
  (
    'd2f7ad26-7c73-4d3f-8df2-87e6f6f4a102',
    'Academia Harmonia',
    'Aulas de música com propósito',
    'Professor particular de violão, piano e canto. Primeira aula experimental gratuita.',
    'Agendar aula',
    'https://example.com/academia-harmonia',
    'dashboard',
    'cream',
    49000,
    true,
    now() + interval '12 months'
  ),
  (
    'd2f7ad26-7c73-4d3f-8df2-87e6f6f4a103',
    'Ateliê de Cordas',
    'Cordas que acompanham sua jornada',
    'Manutenção, encordoamento e acessórios para violão e guitarra em São Paulo.',
    'Ver serviços',
    'https://example.com/atelie-de-cordas',
    'search',
    'gold',
    32000,
    true,
    now() + interval '12 months'
  )
on conflict (id) do update
set
  sponsor = excluded.sponsor,
  title = excluded.title,
  description = excluded.description,
  href = excluded.href,
  placement = excluded.placement,
  active = excluded.active;

commit;
