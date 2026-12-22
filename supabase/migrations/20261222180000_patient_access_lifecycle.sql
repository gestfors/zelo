-- Patient access lifecycle: pending invite -> active only after acceptance,
-- revocation that also closes pending requests, and invite management data.
-- Apply manually only after reviewing this migration against the live Supabase
-- schema, after 20261203220000_patient_shared_access.sql and
-- 20261204100000_patient_access_approval.sql.
--
-- State model for public.acessos_pacientes (derived, no status column):
--   revogado_em is not null                    -> revogado
--   aceito_em is not null (and not revoked)    -> ativo
--   otherwise                                  -> aguardando aceite
-- A pending link grants NO read access: the RLS helper below requires
-- aceito_em, so pacientes/consultas/exames/solicitacoes stay invisible until
-- the invited patient accepts and sets their own password.
reset role;

alter table public.acessos_pacientes
  add column aceito_em timestamptz,
  add column email_convidado text;

comment on column public.acessos_pacientes.aceito_em is
  'When the invited patient accepted and set their own password. Null while the invite is pending; pending links grant no read access.';
comment on column public.acessos_pacientes.email_convidado is
  'E-mail the invite was sent to, kept so the master can see and resend invites. Written only by the convidar-usuario Edge Function (service_role).';

-- Backfill for links created before this migration (they were born "active"
-- at invite time). Criterion, deliberately explicit: a pre-existing link is
-- considered accepted only when the auth user confirmed the e-mail AND no
-- longer carries user_metadata.zelo_invite_pending = true, which is exactly
-- what the acceptance page clears after the patient defines their password.
-- Anyone who only received (or only clicked) the invite stays pending and
-- must finish acceptance to gain read access.
update public.acessos_pacientes a
set aceito_em = coalesce(u.email_confirmed_at, a.criado_em),
    email_convidado = u.email
from auth.users u
where u.id = a.usuario_paciente_id
  and a.aceito_em is null
  and u.email_confirmed_at is not null
  and coalesce(u.raw_user_meta_data ->> 'zelo_invite_pending', 'false') <> 'true';

-- Record the invited e-mail for the remaining (pending/revoked) links too, so
-- the master can resend without retyping it.
update public.acessos_pacientes a
set email_convidado = u.email
from auth.users u
where u.id = a.usuario_paciente_id
  and a.email_convidado is null;

-- Pending links must not read anything: every patient SELECT policy and the
-- solicitar_alteracao_paciente RPC go through this helper.
create or replace function public.zelo_usuario_tem_acesso_paciente(
  p_paciente_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.acessos_pacientes a
    where a.paciente_id = p_paciente_id
      and a.usuario_paciente_id = (select auth.uid())
      and a.aceito_em is not null
      and a.revogado_em is null
  );
$$;

-- Activation happens in the database, not only in the frontend: the invited
-- patient calls this RPC right after setting their password. Returns true
-- when a pending link was activated, false when the account has no pending
-- patient link (for example a generic family invite).
create or replace function public.ativar_acesso_paciente()
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_rows_updated integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501';
  end if;

  update public.acessos_pacientes
  set aceito_em = now()
  where usuario_paciente_id = auth.uid()
    and aceito_em is null
    and revogado_em is null;
  get diagnostics v_rows_updated = row_count;

  return v_rows_updated > 0;
end;
$$;

-- Revocation is transactional: cutting the link and closing every pending
-- request of that patient happen together, so no orphan request stays
-- approvable after revocation. Closed requests are recorded as 'rejeitada'
-- with the master as reviewer and the revocation timestamp. Returns how many
-- pending requests were closed; revoking an already revoked link is a no-op
-- that returns 0.
create or replace function public.revogar_acesso_paciente(
  p_acesso_id uuid
)
returns integer
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_acesso public.acessos_pacientes%rowtype;
  v_pendentes_encerradas integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501';
  end if;

  select * into v_acesso
  from public.acessos_pacientes
  where id = p_acesso_id
  for update;

  if not found
    or not public.zelo_usuario_e_master_paciente(v_acesso.paciente_id) then
    raise exception using errcode = '42501';
  end if;

  if v_acesso.revogado_em is not null then
    return 0;
  end if;

  update public.acessos_pacientes
  set revogado_em = now()
  where id = p_acesso_id;

  update public.solicitacoes_alteracao_paciente
  set status = 'rejeitada',
      revisado_por = auth.uid(),
      revisado_em = now()
  where paciente_id = v_acesso.paciente_id
    and solicitante_user_id = v_acesso.usuario_paciente_id
    and status = 'pendente';
  get diagnostics v_pendentes_encerradas = row_count;

  return v_pendentes_encerradas;
end;
$$;

-- Direct UPDATE of revogado_em by the client is removed so revocation can
-- only happen through the transactional RPC above (which also closes pending
-- requests). SELECT stays as before: master of the patient, or the linked
-- patient account itself.
revoke update on table public.acessos_pacientes from authenticated;
drop policy if exists acessos_pacientes_update_master
  on public.acessos_pacientes;

revoke all on function public.ativar_acesso_paciente() from public, anon;
revoke all on function public.revogar_acesso_paciente(uuid) from public, anon;
grant execute on function public.ativar_acesso_paciente() to authenticated;
grant execute on function public.revogar_acesso_paciente(uuid) to authenticated;
