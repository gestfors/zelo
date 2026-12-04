-- Shared access for one patient account while keeping records owned by the master.
-- Apply manually only after reviewing this migration against the live Supabase schema.
reset role;

revoke truncate, references, trigger on table
  public.pacientes,
  public.consultas,
  public.exames,
  public.anexos,
  public.configuracoes
from public, anon, authenticated;

create table public.acessos_pacientes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  usuario_paciente_id uuid not null references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  revogado_em timestamptz
);

create unique index acessos_pacientes_paciente_ativo_uidx
  on public.acessos_pacientes (paciente_id)
  where revogado_em is null;

create unique index acessos_pacientes_usuario_ativo_uidx
  on public.acessos_pacientes (usuario_paciente_id)
  where revogado_em is null;

alter table public.acessos_pacientes enable row level security;
revoke all on table public.acessos_pacientes from public, anon, authenticated;
grant select on table public.acessos_pacientes to authenticated;
grant update (revogado_em) on table public.acessos_pacientes to authenticated;
grant all on table public.acessos_pacientes to service_role;

create or replace function public.zelo_usuario_e_master_paciente(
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
    from public.pacientes p
    where p.id = p_paciente_id
      and p.user_id = (select auth.uid())
  );
$$;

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
      and a.revogado_em is null
  );
$$;

revoke all on function public.zelo_usuario_e_master_paciente(uuid)
  from public, anon;
revoke all on function public.zelo_usuario_tem_acesso_paciente(uuid)
  from public, anon;
grant execute on function public.zelo_usuario_e_master_paciente(uuid)
  to authenticated;
grant execute on function public.zelo_usuario_tem_acesso_paciente(uuid)
  to authenticated;

create policy acessos_pacientes_select_master_ou_paciente
  on public.acessos_pacientes
  for select to authenticated
  using (
    public.zelo_usuario_e_master_paciente(paciente_id)
    or usuario_paciente_id = (select auth.uid())
  );

create policy acessos_pacientes_update_master
  on public.acessos_pacientes
  for update to authenticated
  using (public.zelo_usuario_e_master_paciente(paciente_id))
  with check (public.zelo_usuario_e_master_paciente(paciente_id));

create policy pacientes_select_paciente_vinculado
  on public.pacientes
  for select to authenticated
  using (public.zelo_usuario_tem_acesso_paciente(id));

create policy consultas_select_paciente_vinculado
  on public.consultas
  for select to authenticated
  using (public.zelo_usuario_tem_acesso_paciente(paciente_id));

create policy exames_select_paciente_vinculado
  on public.exames
  for select to authenticated
  using (public.zelo_usuario_tem_acesso_paciente(paciente_id));

create table public.solicitacoes_alteracao_paciente (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  solicitante_user_id uuid not null references auth.users(id) on delete cascade,
  entidade text not null check (entidade in ('perfil', 'consulta', 'exame')),
  operacao text not null check (
    operacao in ('adicionar', 'editar', 'cancelar')
  ),
  evento_id uuid,
  dados_propostos jsonb not null check (
    jsonb_typeof(dados_propostos) = 'object'
    and pg_column_size(dados_propostos) <= 16384
  ),
  status text not null default 'pendente' check (
    status in ('pendente', 'aprovada', 'rejeitada')
  ),
  revisado_por uuid references auth.users(id) on delete set null,
  revisado_em timestamptz,
  created_at timestamptz not null default now(),
  constraint solicitacoes_alteracao_paciente_alvo_check check (
    (entidade = 'perfil' and operacao = 'editar' and evento_id is null)
    or (
      entidade in ('consulta', 'exame')
      and operacao = 'adicionar'
      and evento_id is null
    )
    or (
      entidade in ('consulta', 'exame')
      and operacao in ('editar', 'cancelar')
      and evento_id is not null
    )
  ),
  constraint solicitacoes_alteracao_paciente_revisao_check check (
    (
      status = 'pendente'
      and revisado_por is null
      and revisado_em is null
    )
    or (
      status in ('aprovada', 'rejeitada')
      and revisado_por is not null
      and revisado_em is not null
    )
  )
);

create index solicitacoes_alteracao_paciente_paciente_status_idx
  on public.solicitacoes_alteracao_paciente (paciente_id, status, created_at);

alter table public.solicitacoes_alteracao_paciente enable row level security;
revoke all on table public.solicitacoes_alteracao_paciente
  from public, anon, authenticated;
grant select, insert on table public.solicitacoes_alteracao_paciente
  to authenticated;
grant all on table public.solicitacoes_alteracao_paciente to service_role;

create policy solicitacoes_alteracao_paciente_select
  on public.solicitacoes_alteracao_paciente
  for select to authenticated
  using (
    public.zelo_usuario_e_master_paciente(paciente_id)
    or (
      solicitante_user_id = (select auth.uid())
      and public.zelo_usuario_tem_acesso_paciente(paciente_id)
    )
  );

create policy solicitacoes_alteracao_paciente_insert_paciente
  on public.solicitacoes_alteracao_paciente
  for insert to authenticated
  with check (
    solicitante_user_id = (select auth.uid())
    and status = 'pendente'
    and revisado_por is null
    and revisado_em is null
    and public.zelo_usuario_tem_acesso_paciente(paciente_id)
  );
