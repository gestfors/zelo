-- Documenta o schema da migration de lembretes por e-mail já aplicada no Supabase.
-- Não executar novamente em projetos onde estes campos, tabela ou políticas existam.
alter table public.configuracoes
  add column if not exists email_lembretes_ativo boolean not null default false,
  add column if not exists email_destino text
    check (email_destino is null or email_destino ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

create table if not exists public.lembretes_email_enviados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo_evento public.tipo_evento not null,
  evento_id uuid not null,
  janela public.janela_lembrete not null,
  data_hora_evento timestamptz not null,
  enviado_em timestamptz not null default now(),
  unique (user_id, tipo_evento, evento_id, janela, data_hora_evento)
);

create index if not exists idx_email_enviados_user
  on public.lembretes_email_enviados(user_id, enviado_em desc);

alter table public.lembretes_email_enviados enable row level security;
alter table public.configuracoes enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'lembretes_email_enviados'
      and policyname = 'email_enviados_select_proprios'
  ) then
    create policy "email_enviados_select_proprios"
      on public.lembretes_email_enviados
      for select to authenticated
      using (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'configuracoes'
      and policyname = 'configuracoes_select_proprias_etapa5'
  ) then
    create policy "configuracoes_select_proprias_etapa5"
      on public.configuracoes
      for select to authenticated
      using (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'configuracoes'
      and policyname = 'configuracoes_insert_proprias_etapa5'
  ) then
    create policy "configuracoes_insert_proprias_etapa5"
      on public.configuracoes
      for insert to authenticated
      with check (user_id = (select auth.uid()));
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'configuracoes'
      and policyname = 'configuracoes_update_proprias_etapa5'
  ) then
    create policy "configuracoes_update_proprias_etapa5"
      on public.configuracoes
      for update to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end
$$;

grant select, insert, update on table public.configuracoes to authenticated;
grant select on table public.lembretes_email_enviados to authenticated;
