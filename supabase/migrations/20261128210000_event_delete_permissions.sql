-- Permit deletion of consultation and exam records by their authenticated owner.
-- Apply manually in Supabase; this migration is never run by the frontend.
grant delete on table public.consultas, public.exames to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'consultas'
      and policyname = 'consultas_delete_proprias'
  ) then
    create policy "consultas_delete_proprias"
      on public.consultas
      for delete to authenticated
      using (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'exames'
      and policyname = 'exames_delete_proprios'
  ) then
    create policy "exames_delete_proprios"
      on public.exames
      for delete to authenticated
      using (user_id = (select auth.uid()));
  end if;
end
$$;
