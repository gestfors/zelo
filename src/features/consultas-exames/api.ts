import { Constants, type Tables } from '@/types/database.types'
import {
  localDateTimeToIso,
  nextLocalDate,
  startOfLocalDate,
} from '@/lib/dates'
import { isEventRescheduled } from '@/features/whatsapp/model'
import { getSupabaseClient } from '@/lib/supabase'
import { deleteAttachment, listAttachments } from './attachments-api'
import type { ConsultationFormValues, ExamFormValues } from './schema'

export type EventKind = 'consulta' | 'exame'
export type Consultation = Tables<'consultas'>
export type Exam = Tables<'exames'>
export type EventStatus = Consultation['status'] | Exam['status']

export type EventRecord =
  { kind: 'consulta'; record: Consultation } | { kind: 'exame'; record: Exam }

export interface EventFilters {
  pacienteId?: string
  status?: string
  de?: string
  ate?: string
}

export interface SaveEventResult {
  remindersInvalidated: boolean
}

function assertQuerySuccess(
  error: { message: string } | null,
  message: string,
) {
  if (error) throw new Error(message)
}

async function invalidateDismissedReminders(
  userId: string,
  kind: EventKind,
  eventId: string,
) {
  const { error } = await getSupabaseClient()
    .from('lembretes_dispensados')
    .delete()
    .eq('user_id', userId)
    .eq('tipo_evento', kind)
    .eq('evento_id', eventId)

  return error === null
}

function getDateBoundaries(filters: EventFilters) {
  return {
    start: filters.de ? startOfLocalDate(filters.de) : undefined,
    endExclusive: filters.ate
      ? startOfLocalDate(nextLocalDate(filters.ate))
      : undefined,
  }
}

export async function listEvents(
  userId: string,
  kind: EventKind,
  filters: EventFilters,
): Promise<EventRecord[]> {
  const client = getSupabaseClient()
  const { start, endExclusive } = getDateBoundaries(filters)

  if (kind === 'consulta') {
    let query = client.from('consultas').select('*').eq('user_id', userId)

    if (filters.pacienteId) query = query.eq('paciente_id', filters.pacienteId)
    if (filters.status) {
      const status = Constants.public.Enums.status_consulta.find(
        (value) => value === filters.status,
      )
      if (!status) throw new Error('Filtro de status inválido.')
      query = query.eq('status', status)
    }
    if (start) query = query.gte('data_hora', start)
    if (endExclusive) query = query.lt('data_hora', endExclusive)

    const { data, error } = await query.order('data_hora', {
      ascending: true,
    })
    assertQuerySuccess(error, 'Não foi possível carregar as consultas.')
    if (!data) throw new Error('Não foi possível carregar as consultas.')

    return data.map((record) => ({ kind, record }))
  }

  let query = client.from('exames').select('*').eq('user_id', userId)
  if (filters.pacienteId) query = query.eq('paciente_id', filters.pacienteId)
  if (filters.status) {
    const status = Constants.public.Enums.status_exame.find(
      (value) => value === filters.status,
    )
    if (!status) throw new Error('Filtro de status inválido.')
    query = query.eq('status', status)
  }
  if (start) query = query.gte('data_hora', start)
  if (endExclusive) query = query.lt('data_hora', endExclusive)

  const { data, error } = await query.order('data_hora', {
    ascending: true,
  })
  assertQuerySuccess(error, 'Não foi possível carregar os exames.')
  if (!data) throw new Error('Não foi possível carregar os exames.')

  return data.map((record) => ({ kind, record }))
}

export async function getEvent(
  userId: string,
  kind: EventKind,
  eventId: string,
): Promise<EventRecord | null> {
  const client = getSupabaseClient()

  if (kind === 'consulta') {
    const { data, error } = await client
      .from('consultas')
      .select('*')
      .eq('user_id', userId)
      .eq('id', eventId)
      .maybeSingle()
    assertQuerySuccess(error, 'Não foi possível carregar esta consulta.')

    return data ? { kind, record: data } : null
  }

  const { data, error } = await client
    .from('exames')
    .select('*')
    .eq('user_id', userId)
    .eq('id', eventId)
    .maybeSingle()
  assertQuerySuccess(error, 'Não foi possível carregar este exame.')

  return data ? { kind, record: data } : null
}

export async function saveConsultation(
  userId: string,
  values: ConsultationFormValues,
  existing?: Consultation,
): Promise<SaveEventResult> {
  const client = getSupabaseClient()
  const payload = {
    paciente_id: values.paciente_id,
    medico: values.medico.trim(),
    especialidade: values.especialidade?.trim() || null,
    local: values.local?.trim() || null,
    data_hora: localDateTimeToIso(values.data_hora),
    status: values.status,
    recomendacoes: values.recomendacoes?.trim() || null,
    medicamentos: values.medicamentos?.trim() || null,
    proxima_consulta_sugerida: values.proxima_consulta_sugerida?.trim() || null,
    lembrete_app: values.lembrete_app,
  }

  if (existing) {
    const scheduleChanged = isEventRescheduled(
      existing.data_hora,
      payload.data_hora,
    )
    const { data, error } = await client
      .from('consultas')
      .update({
        ...payload,
        whatsapp_enviado_em: !scheduleChanged
          ? existing.whatsapp_enviado_em
          : null,
      })
      .eq('id', existing.id)
      .eq('user_id', userId)
      .select('id')
      .single()
    if (error || !data) {
      throw new Error('Não foi possível atualizar esta consulta.')
    }

    const remindersInvalidated =
      !scheduleChanged && payload.status === existing.status
        ? true
        : await invalidateDismissedReminders(userId, 'consulta', existing.id)

    return { remindersInvalidated }
  }

  const { error } = await client
    .from('consultas')
    .insert({ ...payload, user_id: userId })
  assertQuerySuccess(error, 'Não foi possível cadastrar esta consulta.')

  return { remindersInvalidated: true }
}

export async function saveExam(
  userId: string,
  values: ExamFormValues,
  existing?: Exam,
): Promise<SaveEventResult> {
  const client = getSupabaseClient()
  const payload = {
    paciente_id: values.paciente_id,
    nome_exame: values.nome_exame.trim(),
    medico_solicitante: values.medico_solicitante?.trim() || null,
    local: values.local?.trim() || null,
    data_hora: localDateTimeToIso(values.data_hora),
    status: values.status,
    preparo: values.preparo?.trim() || null,
    laudo: values.laudo?.trim() || null,
    lembrete_app: values.lembrete_app,
  }

  if (existing) {
    const scheduleChanged = isEventRescheduled(
      existing.data_hora,
      payload.data_hora,
    )
    const { data, error } = await client
      .from('exames')
      .update({
        ...payload,
        whatsapp_enviado_em: !scheduleChanged
          ? existing.whatsapp_enviado_em
          : null,
      })
      .eq('id', existing.id)
      .eq('user_id', userId)
      .select('id')
      .single()
    if (error || !data) {
      throw new Error('Não foi possível atualizar este exame.')
    }

    const remindersInvalidated =
      !scheduleChanged && payload.status === existing.status
        ? true
        : await invalidateDismissedReminders(userId, 'exame', existing.id)

    return { remindersInvalidated }
  }

  const { error } = await client
    .from('exames')
    .insert({ ...payload, user_id: userId })
  assertQuerySuccess(error, 'Não foi possível cadastrar este exame.')

  return { remindersInvalidated: true }
}

export async function updateEventStatus(
  userId: string,
  kind: EventKind,
  eventId: string,
  currentStatus: string,
  nextStatus: string,
): Promise<SaveEventResult> {
  const client = getSupabaseClient()

  if (kind === 'consulta') {
    const status = Constants.public.Enums.status_consulta.find(
      (value) => value === nextStatus,
    )
    if (!status) throw new Error('Status de consulta inválido.')

    const { data, error } = await client
      .from('consultas')
      .update({ status })
      .eq('id', eventId)
      .eq('user_id', userId)
      .select('id')
      .single()
    if (error || !data) {
      throw new Error('Não foi possível atualizar o status.')
    }

    const remindersInvalidated =
      currentStatus === status
        ? true
        : await invalidateDismissedReminders(userId, kind, eventId)

    return { remindersInvalidated }
  }

  const status = Constants.public.Enums.status_exame.find(
    (value) => value === nextStatus,
  )
  if (!status) throw new Error('Status de exame inválido.')

  const { data, error } = await client
    .from('exames')
    .update({ status })
    .eq('id', eventId)
    .eq('user_id', userId)
    .select('id')
    .single()
  if (error || !data) {
    throw new Error('Não foi possível atualizar o status.')
  }

  const remindersInvalidated =
    currentStatus === status
      ? true
      : await invalidateDismissedReminders(userId, kind, eventId)

  return { remindersInvalidated }
}

export async function deleteEvent(
  userId: string,
  kind: EventKind,
  eventId: string,
) {
  const client = getSupabaseClient()
  const attachments = await listAttachments(userId, kind, eventId)

  for (const attachment of attachments) {
    const result = await deleteAttachment(userId, attachment)
    if (!result.complete) {
      throw new Error('NÃO FOI POSSÍVEL REMOVER OS ANEXOS')
    }
  }

  const result =
    kind === 'consulta'
      ? await client
          .from('consultas')
          .delete()
          .eq('id', eventId)
          .eq('user_id', userId)
          .select('id')
          .maybeSingle()
      : await client
          .from('exames')
          .delete()
          .eq('id', eventId)
          .eq('user_id', userId)
          .select('id')
          .maybeSingle()

  if (result.error || !result.data) {
    throw new Error('NÃO FOI POSSÍVEL EXCLUIR O REGISTRO')
  }
}

export async function getEventSuggestions(userId: string) {
  const client = getSupabaseClient()
  const [consultationsResult, examsResult] = await Promise.all([
    client
      .from('consultas')
      .select('medico, especialidade, local')
      .eq('user_id', userId),
    client
      .from('exames')
      .select('medico_solicitante, local')
      .eq('user_id', userId),
  ])
  assertQuerySuccess(
    consultationsResult.error,
    'Não foi possível carregar sugestões anteriores.',
  )
  if (!consultationsResult.data) {
    throw new Error('Não foi possível carregar sugestões anteriores.')
  }
  assertQuerySuccess(
    examsResult.error,
    'Não foi possível carregar sugestões anteriores.',
  )
  if (!examsResult.data) {
    throw new Error('Não foi possível carregar sugestões anteriores.')
  }

  const unique = (values: Array<string | null>) =>
    [
      ...new Set(
        values
          .map((value) => value?.trim())
          .filter((value): value is string => Boolean(value)),
      ),
    ].sort((left, right) => left.localeCompare(right, 'pt-BR'))

  return {
    medicos: unique([
      ...consultationsResult.data.map((record) => record.medico),
      ...examsResult.data.map((record) => record.medico_solicitante),
    ]),
    especialidades: unique(
      consultationsResult.data.map((record) => record.especialidade),
    ),
    locais: unique([
      ...consultationsResult.data.map((record) => record.local),
      ...examsResult.data.map((record) => record.local),
    ]),
  }
}
