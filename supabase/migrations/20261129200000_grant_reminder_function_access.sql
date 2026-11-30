-- Give the existing reminder Edge Function the minimum table privileges it
-- needs when it connects with the Supabase service_role key.
-- RLS remains enabled; service_role bypasses RLS by design.
-- RESET ROLE handles SQL Editor sessions opened as authenticated with a
-- postgres session owner, as in this project's earlier privilege fixes.
reset role;

grant usage on schema public to service_role;

grant select on table
  public.consultas,
  public.exames,
  public.pacientes,
  public.configuracoes
to service_role;

grant select, delete on table public.push_subscriptions to service_role;

grant insert, delete on table
  public.lembretes_email_enviados,
  public.lembretes_push_enviados
to service_role;
