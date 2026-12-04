revoke insert on table public.solicitacoes_alteracao_paciente
  from public, anon, authenticated;

create unique index solicitacoes_paciente_perfil_pendente_uidx
  on public.solicitacoes_alteracao_paciente (paciente_id)
  where status = 'pendente' and entidade = 'perfil';

create unique index solicitacoes_paciente_evento_pendente_uidx
  on public.solicitacoes_alteracao_paciente (paciente_id, entidade, evento_id)
  where status = 'pendente' and evento_id is not null;

create or replace function public.solicitar_alteracao_paciente(
  p_paciente_id uuid,
  p_entidade text,
  p_operacao text,
  p_evento_id uuid,
  p_dados_propostos jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_solicitacao_id uuid;
begin
  if auth.uid() is null
    or not public.zelo_usuario_tem_acesso_paciente(p_paciente_id) then
    raise exception using errcode = '42501';
  end if;

  if p_dados_propostos is null
    or jsonb_typeof(p_dados_propostos) <> 'object'
    or pg_column_size(p_dados_propostos) > 16384 then
    raise exception using errcode = '22023';
  end if;

  if p_entidade = 'perfil' and p_operacao = 'editar' then
    if p_evento_id is not null
      or not (p_dados_propostos ?& array[
        'nome', 'data_nascimento', 'telefone', 'convenio', 'observacoes'
      ])
      or p_dados_propostos - array[
        'nome', 'data_nascimento', 'telefone', 'convenio', 'observacoes'
      ] <> '{}'::jsonb
      or jsonb_typeof(p_dados_propostos->'nome') <> 'string'
      or char_length(trim(p_dados_propostos->>'nome')) not between 2 and 100
      or jsonb_typeof(p_dados_propostos->'data_nascimento') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'telefone') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'convenio') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'observacoes') not in ('string', 'null')
      or char_length(coalesce(p_dados_propostos->>'convenio', '')) > 120
      or char_length(coalesce(p_dados_propostos->>'observacoes', '')) > 2000
      or (
        p_dados_propostos->>'telefone' is not null
        and p_dados_propostos->>'telefone' !~ '^55[0-9]{10,11}$'
      )
      or (
        p_dados_propostos->>'data_nascimento' is not null
        and p_dados_propostos->>'data_nascimento' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      ) then
      raise exception using errcode = '22023';
    end if;
    if p_dados_propostos->>'data_nascimento' is not null then
      perform (p_dados_propostos->>'data_nascimento')::date;
    end if;
  elsif p_entidade in ('consulta', 'exame')
    and p_operacao = 'cancelar' then
    if p_evento_id is null or p_dados_propostos <> '{}'::jsonb then
      raise exception using errcode = '22023';
    end if;
  elsif p_entidade = 'consulta'
    and p_operacao in ('adicionar', 'editar') then
    if (p_operacao = 'adicionar' and p_evento_id is not null)
      or (p_operacao = 'editar' and p_evento_id is null)
      or not (p_dados_propostos ?& array[
        'medico', 'especialidade', 'local', 'data_hora', 'status',
        'recomendacoes', 'medicamentos', 'proxima_consulta_sugerida',
        'lembrete_app'
      ])
      or p_dados_propostos - array[
        'medico', 'especialidade', 'local', 'data_hora', 'status',
        'recomendacoes', 'medicamentos', 'proxima_consulta_sugerida',
        'lembrete_app'
      ] <> '{}'::jsonb
      or jsonb_typeof(p_dados_propostos->'medico') <> 'string'
      or char_length(trim(p_dados_propostos->>'medico')) not between 1 and 160
      or jsonb_typeof(p_dados_propostos->'especialidade') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'local') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'data_hora') <> 'string'
      or jsonb_typeof(p_dados_propostos->'status') <> 'string'
      or p_dados_propostos->>'status' not in ('agendado', 'confirmado', 'realizado')
      or jsonb_typeof(p_dados_propostos->'recomendacoes') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'medicamentos') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'proxima_consulta_sugerida') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'lembrete_app') <> 'string'
      or p_dados_propostos->>'lembrete_app' not in ('nenhum', '7d', '24h', 'ambos')
      or char_length(coalesce(p_dados_propostos->>'especialidade', '')) > 120
      or char_length(coalesce(p_dados_propostos->>'local', '')) > 200
      or char_length(coalesce(p_dados_propostos->>'recomendacoes', '')) > 2000
      or char_length(coalesce(p_dados_propostos->>'medicamentos', '')) > 2000
      or char_length(coalesce(p_dados_propostos->>'proxima_consulta_sugerida', '')) > 500 then
      raise exception using errcode = '22023';
    end if;
    perform (p_dados_propostos->>'data_hora')::timestamptz;
  elsif p_entidade = 'exame'
    and p_operacao in ('adicionar', 'editar') then
    if (p_operacao = 'adicionar' and p_evento_id is not null)
      or (p_operacao = 'editar' and p_evento_id is null)
      or not (p_dados_propostos ?& array[
        'nome_exame', 'medico_solicitante', 'local', 'data_hora', 'status',
        'preparo', 'laudo', 'lembrete_app'
      ])
      or p_dados_propostos - array[
        'nome_exame', 'medico_solicitante', 'local', 'data_hora', 'status',
        'preparo', 'laudo', 'lembrete_app'
      ] <> '{}'::jsonb
      or jsonb_typeof(p_dados_propostos->'nome_exame') <> 'string'
      or char_length(trim(p_dados_propostos->>'nome_exame')) not between 1 and 160
      or jsonb_typeof(p_dados_propostos->'medico_solicitante') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'local') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'data_hora') <> 'string'
      or jsonb_typeof(p_dados_propostos->'status') <> 'string'
      or p_dados_propostos->>'status' not in (
        'agendado', 'em_preparo', 'realizado', 'aguardando_resultado',
        'resultado_disponivel'
      )
      or jsonb_typeof(p_dados_propostos->'preparo') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'laudo') not in ('string', 'null')
      or jsonb_typeof(p_dados_propostos->'lembrete_app') <> 'string'
      or p_dados_propostos->>'lembrete_app' not in ('nenhum', '7d', '24h', 'ambos')
      or char_length(coalesce(p_dados_propostos->>'medico_solicitante', '')) > 160
      or char_length(coalesce(p_dados_propostos->>'local', '')) > 200
      or char_length(coalesce(p_dados_propostos->>'preparo', '')) > 2000
      or char_length(coalesce(p_dados_propostos->>'laudo', '')) > 2000 then
      raise exception using errcode = '22023';
    end if;
    perform (p_dados_propostos->>'data_hora')::timestamptz;
  else
    raise exception using errcode = '22023';
  end if;

  if p_entidade in ('consulta', 'exame')
    and p_operacao in ('editar', 'cancelar') then
    if p_entidade = 'consulta' and not exists (
      select 1 from public.consultas c
      where c.id = p_evento_id and c.paciente_id = p_paciente_id
    ) then
      raise exception using errcode = '22023';
    elsif p_entidade = 'exame' and not exists (
      select 1 from public.exames e
      where e.id = p_evento_id and e.paciente_id = p_paciente_id
    ) then
      raise exception using errcode = '22023';
    end if;
  end if;

  insert into public.solicitacoes_alteracao_paciente (
    paciente_id,
    solicitante_user_id,
    entidade,
    operacao,
    evento_id,
    dados_propostos
  ) values (
    p_paciente_id,
    auth.uid(),
    p_entidade,
    p_operacao,
    p_evento_id,
    p_dados_propostos
  )
  returning id into v_solicitacao_id;

  return v_solicitacao_id;
end;
$$;

create or replace function public.revisar_solicitacao_paciente(
  p_solicitacao_id uuid,
  p_decisao text
)
returns void
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_solicitacao public.solicitacoes_alteracao_paciente%rowtype;
  v_master_user_id uuid;
  v_rows_updated integer;
begin
  if auth.uid() is null
    or p_decisao is null
    or p_decisao not in ('aprovar', 'rejeitar') then
    raise exception using errcode = '42501';
  end if;

  select * into v_solicitacao
  from public.solicitacoes_alteracao_paciente
  where id = p_solicitacao_id
  for update;

  if not found or v_solicitacao.status <> 'pendente' then
    raise exception using errcode = '22023';
  end if;

  select p.user_id into v_master_user_id
  from public.pacientes p
  where p.id = v_solicitacao.paciente_id;

  if v_master_user_id is distinct from auth.uid() then
    raise exception using errcode = '42501';
  end if;

  if p_decisao = 'aprovar' then
    if v_solicitacao.entidade = 'perfil' then
      update public.pacientes
      set nome = v_solicitacao.dados_propostos->>'nome',
          data_nascimento = nullif(v_solicitacao.dados_propostos->>'data_nascimento', '')::date,
          telefone = nullif(v_solicitacao.dados_propostos->>'telefone', ''),
          convenio = nullif(v_solicitacao.dados_propostos->>'convenio', ''),
          observacoes = nullif(v_solicitacao.dados_propostos->>'observacoes', '')
      where id = v_solicitacao.paciente_id
        and user_id = v_master_user_id;
      get diagnostics v_rows_updated = row_count;
    elsif v_solicitacao.entidade = 'consulta'
      and v_solicitacao.operacao = 'adicionar' then
      insert into public.consultas (
        user_id, paciente_id, medico, especialidade, local, data_hora,
        status, recomendacoes, medicamentos, proxima_consulta_sugerida,
        lembrete_app
      ) values (
        v_master_user_id,
        v_solicitacao.paciente_id,
        v_solicitacao.dados_propostos->>'medico',
        nullif(v_solicitacao.dados_propostos->>'especialidade', ''),
        nullif(v_solicitacao.dados_propostos->>'local', ''),
        (v_solicitacao.dados_propostos->>'data_hora')::timestamptz,
        (v_solicitacao.dados_propostos->>'status')::public.status_consulta,
        nullif(v_solicitacao.dados_propostos->>'recomendacoes', ''),
        nullif(v_solicitacao.dados_propostos->>'medicamentos', ''),
        nullif(v_solicitacao.dados_propostos->>'proxima_consulta_sugerida', ''),
        (v_solicitacao.dados_propostos->>'lembrete_app')::public.lembrete_app_pref
      );
    elsif v_solicitacao.entidade = 'consulta'
      and v_solicitacao.operacao = 'editar' then
      update public.consultas
      set medico = v_solicitacao.dados_propostos->>'medico',
          especialidade = nullif(v_solicitacao.dados_propostos->>'especialidade', ''),
          local = nullif(v_solicitacao.dados_propostos->>'local', ''),
          data_hora = (v_solicitacao.dados_propostos->>'data_hora')::timestamptz,
          status = (v_solicitacao.dados_propostos->>'status')::public.status_consulta,
          recomendacoes = nullif(v_solicitacao.dados_propostos->>'recomendacoes', ''),
          medicamentos = nullif(v_solicitacao.dados_propostos->>'medicamentos', ''),
          proxima_consulta_sugerida = nullif(v_solicitacao.dados_propostos->>'proxima_consulta_sugerida', ''),
          lembrete_app = (v_solicitacao.dados_propostos->>'lembrete_app')::public.lembrete_app_pref,
          whatsapp_enviado_em = case
            when data_hora is distinct from (v_solicitacao.dados_propostos->>'data_hora')::timestamptz then null
            else whatsapp_enviado_em
          end
      where id = v_solicitacao.evento_id
        and paciente_id = v_solicitacao.paciente_id
        and user_id = v_master_user_id;
      get diagnostics v_rows_updated = row_count;
    elsif v_solicitacao.entidade = 'consulta'
      and v_solicitacao.operacao = 'cancelar' then
      update public.consultas
      set status = 'cancelado'
      where id = v_solicitacao.evento_id
        and paciente_id = v_solicitacao.paciente_id
        and user_id = v_master_user_id;
      get diagnostics v_rows_updated = row_count;
    elsif v_solicitacao.entidade = 'exame'
      and v_solicitacao.operacao = 'adicionar' then
      insert into public.exames (
        user_id, paciente_id, nome_exame, medico_solicitante, local,
        data_hora, status, preparo, laudo, lembrete_app
      ) values (
        v_master_user_id,
        v_solicitacao.paciente_id,
        v_solicitacao.dados_propostos->>'nome_exame',
        nullif(v_solicitacao.dados_propostos->>'medico_solicitante', ''),
        nullif(v_solicitacao.dados_propostos->>'local', ''),
        (v_solicitacao.dados_propostos->>'data_hora')::timestamptz,
        (v_solicitacao.dados_propostos->>'status')::public.status_exame,
        nullif(v_solicitacao.dados_propostos->>'preparo', ''),
        nullif(v_solicitacao.dados_propostos->>'laudo', ''),
        (v_solicitacao.dados_propostos->>'lembrete_app')::public.lembrete_app_pref
      );
    elsif v_solicitacao.entidade = 'exame'
      and v_solicitacao.operacao = 'editar' then
      update public.exames
      set nome_exame = v_solicitacao.dados_propostos->>'nome_exame',
          medico_solicitante = nullif(v_solicitacao.dados_propostos->>'medico_solicitante', ''),
          local = nullif(v_solicitacao.dados_propostos->>'local', ''),
          data_hora = (v_solicitacao.dados_propostos->>'data_hora')::timestamptz,
          status = (v_solicitacao.dados_propostos->>'status')::public.status_exame,
          preparo = nullif(v_solicitacao.dados_propostos->>'preparo', ''),
          laudo = nullif(v_solicitacao.dados_propostos->>'laudo', ''),
          lembrete_app = (v_solicitacao.dados_propostos->>'lembrete_app')::public.lembrete_app_pref,
          whatsapp_enviado_em = case
            when data_hora is distinct from (v_solicitacao.dados_propostos->>'data_hora')::timestamptz then null
            else whatsapp_enviado_em
          end
      where id = v_solicitacao.evento_id
        and paciente_id = v_solicitacao.paciente_id
        and user_id = v_master_user_id;
      get diagnostics v_rows_updated = row_count;
    elsif v_solicitacao.entidade = 'exame'
      and v_solicitacao.operacao = 'cancelar' then
      update public.exames
      set status = 'cancelado'
      where id = v_solicitacao.evento_id
        and paciente_id = v_solicitacao.paciente_id
        and user_id = v_master_user_id;
      get diagnostics v_rows_updated = row_count;
    end if;

    if v_solicitacao.evento_id is not null then
      delete from public.lembretes_dispensados
      where user_id = v_master_user_id
        and evento_id = v_solicitacao.evento_id
        and tipo_evento = v_solicitacao.entidade::public.tipo_evento;
    end if;

    if v_solicitacao.operacao in ('editar', 'cancelar')
      and v_rows_updated = 0 then
      raise exception using errcode = '22023';
    end if;

    update public.solicitacoes_alteracao_paciente
    set status = 'aprovada',
        revisado_por = auth.uid(),
        revisado_em = now()
    where id = p_solicitacao_id;
  else
    update public.solicitacoes_alteracao_paciente
    set status = 'rejeitada',
        revisado_por = auth.uid(),
        revisado_em = now()
    where id = p_solicitacao_id;
  end if;
end;
$$;

revoke all on function public.solicitar_alteracao_paciente(uuid, text, text, uuid, jsonb)
  from public, anon;
revoke all on function public.revisar_solicitacao_paciente(uuid, text)
  from public, anon;
grant execute on function public.solicitar_alteracao_paciente(uuid, text, text, uuid, jsonb)
  to authenticated;
grant execute on function public.revisar_solicitacao_paciente(uuid, text)
  to authenticated;
