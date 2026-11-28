-- Perfil básico de cada conta Zelo e armazenamento privado de avatares.
-- Execute manualmente no SQL Editor do Supabase antes de publicar o front-end.
-- Restaura o papel postgres da sessão administrativa do SQL Editor.
reset role;

create table if not exists public.perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 100),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.perfis enable row level security;
revoke all on table public.perfis from anon;
grant select, insert, update on table public.perfis to authenticated;

drop policy if exists perfis_select_proprio on public.perfis;
create policy perfis_select_proprio
  on public.perfis
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists perfis_insert_proprio on public.perfis;
create policy perfis_insert_proprio
  on public.perfis
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists perfis_update_proprio on public.perfis;
create policy perfis_update_proprio
  on public.perfis
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'avatares',
  'avatares',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatares_select_proprios on storage.objects;
create policy avatares_select_proprios
  on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatares'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists avatares_insert_proprios on storage.objects;
create policy avatares_insert_proprios
  on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatares'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists avatares_update_proprios on storage.objects;
create policy avatares_update_proprios
  on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatares'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'avatares'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists avatares_delete_proprios on storage.objects;
create policy avatares_delete_proprios
  on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatares'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
