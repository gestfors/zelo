-- Grants and owner-scoped policies required by the app's read/snooze actions.
-- Review against the project's current policies before applying; this file is
-- not executed automatically by the frontend.
alter table public.lembretes_dispensados enable row level security;

grant select, insert, update
  on table public.lembretes_dispensados
  to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'lembretes_dispensados'
      and policyname = 'lembretes_dispensados_select_proprios_etapa5'
  ) then
    create policy "lembretes_dispensados_select_proprios_etapa5"
      on public.lembretes_dispensados
      for select to authenticated
      using (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'lembretes_dispensados'
      and policyname = 'lembretes_dispensados_insert_proprios_etapa5'
  ) then
    create policy "lembretes_dispensados_insert_proprios_etapa5"
      on public.lembretes_dispensados
      for insert to authenticated
      with check (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'lembretes_dispensados'
      and policyname = 'lembretes_dispensados_update_proprios_etapa5'
  ) then
    create policy "lembretes_dispensados_update_proprios_etapa5"
      on public.lembretes_dispensados
      for update to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end
$$;
