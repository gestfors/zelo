import { getSupabaseClient } from '@/lib/supabase'
import type { Json, Tables } from '@/types/database.types'
import {
  derivePatientAccessState,
  type PatientAccessState,
} from './access-state'

export type PatientAccessLink = Tables<'acessos_pacientes'>

export type PatientAccessRequest = Tables<'solicitacoes_alteracao_paciente'>
export type PatientProfile = Pick<
  Tables<'pacientes'>,
  | 'id'
  | 'nome'
  | 'data_nascimento'
  | 'telefone'
  | 'convenio'
  | 'observacoes'
  | 'cor'
  | 'ativo'
  | 'created_at'
>
export type PatientConsultation = Pick<
  Tables<'consultas'>,
  | 'id'
  | 'paciente_id'
  | 'medico'
  | 'especialidade'
  | 'local'
  | 'data_hora'
  | 'status'
  | 'recomendacoes'
  | 'medicamentos'
  | 'proxima_consulta_sugerida'
  | 'lembrete_app'
  | 'whatsapp_enviado_em'
  | 'created_at'
>
export type PatientExam = Pick<
  Tables<'exames'>,
  | 'id'
  | 'paciente_id'
  | 'nome_exame'
  | 'medico_solicitante'
  | 'local'
  | 'data_hora'
  | 'status'
  | 'preparo'
  | 'laudo'
  | 'lembrete_app'
  | 'whatsapp_enviado_em'
  | 'created_at'
>
export type PatientPortalEvent =
  | { kind: 'consulta'; record: PatientConsultation }
  | { kind: 'exame'; record: PatientExam }

export interface PatientAccess {
  accessId: string
  patient: PatientProfile
}

export interface MasterPatientRequest {
  request: PatientAccessRequest
  currentEvent?: { title: string; dateTime: string }
}

/** Vínculo da própria conta, em qualquer estado (o mais recente). */
export interface OwnPatientAccessLink {
  link: PatientAccessLink
  state: PatientAccessState
}

export async function getOwnPatientAccessLink(
  userId: string,
): Promise<OwnPatientAccessLink | null> {
  const { data, error } = await getSupabaseClient()
    .from('acessos_pacientes')
    .select('*')
    .eq('usuario_paciente_id', userId)
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw new Error('Não foi possível verificar o acesso ao perfil.')
  }
  if (!data) return null

  return { link: data, state: derivePatientAccessState(data) }
}

export async function getPatientAccess(
  userId: string,
): Promise<PatientAccess | null> {
  const client = getSupabaseClient()
  const { data: access, error: accessError } = await client
    .from('acessos_pacientes')
    .select('id,paciente_id')
    .eq('usuario_paciente_id', userId)
    .not('aceito_em', 'is', null)
    .is('revogado_em', null)
    .maybeSingle()

  if (accessError) {
    throw new Error('Não foi possível verificar o acesso ao perfil.')
  }
  if (!access) return null

  const { data: patient, error: patientError } = await client
    .from('pacientes')
    .select(
      'id,nome,data_nascimento,telefone,convenio,observacoes,cor,ativo,created_at',
    )
    .eq('id', access.paciente_id)
    .maybeSingle()

  if (patientError || !patient) {
    throw new Error('Não foi possível carregar o perfil vinculado.')
  }

  return { accessId: access.id, patient }
}

export async function listPatientEvents(
  patientId: string,
): Promise<PatientPortalEvent[]> {
  const client = getSupabaseClient()
  const [consultationsResult, examsResult] = await Promise.all([
    client
      .from('consultas')
      .select(
        'id,paciente_id,medico,especialidade,local,data_hora,status,recomendacoes,medicamentos,proxima_consulta_sugerida,lembrete_app,whatsapp_enviado_em,created_at',
      )
      .eq('paciente_id', patientId)
      .order('data_hora', { ascending: true }),
    client
      .from('exames')
      .select(
        'id,paciente_id,nome_exame,medico_solicitante,local,data_hora,status,preparo,laudo,lembrete_app,whatsapp_enviado_em,created_at',
      )
      .eq('paciente_id', patientId)
      .order('data_hora', { ascending: true }),
  ])

  if (consultationsResult.error || !consultationsResult.data) {
    throw new Error('Não foi possível carregar suas consultas.')
  }
  if (examsResult.error || !examsResult.data) {
    throw new Error('Não foi possível carregar seus exames.')
  }

  return [
    ...consultationsResult.data.map((record) => ({
      kind: 'consulta' as const,
      record,
    })),
    ...examsResult.data.map((record) => ({ kind: 'exame' as const, record })),
  ].sort(
    (left, right) =>
      Date.parse(left.record.data_hora) - Date.parse(right.record.data_hora),
  )
}

export async function listPatientRequests(
  patientId: string,
): Promise<PatientAccessRequest[]> {
  const { data, error } = await getSupabaseClient()
    .from('solicitacoes_alteracao_paciente')
    .select('*')
    .eq('paciente_id', patientId)
    .order('created_at', { ascending: false })

  if (error || !data) {
    throw new Error('Não foi possível carregar suas solicitações.')
  }

  return data
}

export async function listMasterPatientRequests(
  patientIds: string[],
): Promise<MasterPatientRequest[]> {
  if (patientIds.length === 0) return []

  const client = getSupabaseClient()
  const { data, error } = await client
    .from('solicitacoes_alteracao_paciente')
    .select('*')
    .in('paciente_id', patientIds)
    .eq('status', 'pendente')
    .order('created_at', { ascending: true })

  if (error || !data) {
    throw new Error('Não foi possível carregar as solicitações pendentes.')
  }

  const consultationIds = data.flatMap((request) =>
    request.entidade === 'consulta' && request.evento_id
      ? [request.evento_id]
      : [],
  )
  const examIds = data.flatMap((request) =>
    request.entidade === 'exame' && request.evento_id
      ? [request.evento_id]
      : [],
  )
  const [consultationsResult, examsResult] = await Promise.all([
    consultationIds.length > 0
      ? client
          .from('consultas')
          .select('id,paciente_id,medico,data_hora')
          .in('id', consultationIds)
      : Promise.resolve({ data: [], error: null }),
    examIds.length > 0
      ? client
          .from('exames')
          .select('id,paciente_id,nome_exame,data_hora')
          .in('id', examIds)
      : Promise.resolve({ data: [], error: null }),
  ])

  if (consultationsResult.error || !consultationsResult.data) {
    throw new Error('Não foi possível carregar o compromisso solicitado.')
  }
  if (examsResult.error || !examsResult.data) {
    throw new Error('Não foi possível carregar o compromisso solicitado.')
  }

  const eventLabels = new Map<
    string,
    { patientId: string; title: string; dateTime: string }
  >()
  for (const event of consultationsResult.data) {
    eventLabels.set(`consulta:${event.id}`, {
      patientId: event.paciente_id,
      title: event.medico,
      dateTime: event.data_hora,
    })
  }
  for (const event of examsResult.data) {
    eventLabels.set(`exame:${event.id}`, {
      patientId: event.paciente_id,
      title: event.nome_exame,
      dateTime: event.data_hora,
    })
  }

  return data.map((request) => {
    const current =
      request.evento_id && request.entidade !== 'perfil'
        ? eventLabels.get(`${request.entidade}:${request.evento_id}`)
        : undefined

    return {
      request,
      currentEvent:
        current?.patientId === request.paciente_id
          ? { title: current.title, dateTime: current.dateTime }
          : undefined,
    }
  })
}

export async function submitPatientRequest(input: {
  patientId: string
  entity: PatientAccessRequest['entidade']
  operation: PatientAccessRequest['operacao']
  eventId: string | null
  proposedData: Json
}) {
  const { data, error } = await getSupabaseClient().rpc(
    'solicitar_alteracao_paciente',
    {
      p_paciente_id: input.patientId,
      p_entidade: input.entity,
      p_operacao: input.operation,
      p_evento_id: input.eventId,
      p_dados_propostos: input.proposedData,
    },
  )

  if (error || !data) {
    throw new Error('Não foi possível enviar a solicitação.')
  }

  return data
}

export async function reviewPatientRequest(
  requestId: string,
  decision: 'aprovar' | 'rejeitar',
) {
  const { error } = await getSupabaseClient().rpc(
    'revisar_solicitacao_paciente',
    { p_solicitacao_id: requestId, p_decisao: decision },
  )

  if (error) {
    throw new Error('Não foi possível concluir a revisão da solicitação.')
  }
}

/** Todos os vínculos dos pacientes do master, para a gestão de convites. */
export async function listMasterPatientAccessLinks(
  patientIds: string[],
): Promise<PatientAccessLink[]> {
  if (patientIds.length === 0) return []

  const { data, error } = await getSupabaseClient()
    .from('acessos_pacientes')
    .select('*')
    .in('paciente_id', patientIds)
    .order('criado_em', { ascending: false })

  if (error || !data) {
    throw new Error('Não foi possível carregar os acessos dos pacientes.')
  }

  return data
}

/**
 * Ativa o vínculo pendente da própria conta. Chamado logo depois de o
 * paciente definir a senha no aceite do convite; a ativação vale no banco
 * (RLS), não só na interface. Retorna false para convites sem vínculo de
 * paciente (conta familiar comum).
 */
export async function activatePatientAccess(): Promise<boolean> {
  const { data, error } = await getSupabaseClient().rpc(
    'ativar_acesso_paciente',
  )

  if (error) {
    throw new Error('Não foi possível ativar o acesso ao perfil.')
  }

  return data === true
}

/**
 * Revoga o acesso pela RPC transacional: corta a leitura e encerra as
 * solicitações pendentes daquele paciente como rejeitadas. Retorna quantas
 * solicitações pendentes foram encerradas.
 */
export async function revokePatientAccess(accessId: string): Promise<number> {
  const { data, error } = await getSupabaseClient().rpc(
    'revogar_acesso_paciente',
    { p_acesso_id: accessId },
  )

  if (error || typeof data !== 'number') {
    throw new Error('Não foi possível revogar o acesso.')
  }

  return data
}
