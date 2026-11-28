import type { Tables } from '@/types/database.types'
import { getSupabaseClient } from '@/lib/supabase'
import type { ReminderSettingsFormValues } from '@/features/configuracoes/schema'
import type {
  ConsultationReminderSource,
  ExamReminderSource,
  Reminder,
  ReminderDismissal,
} from './model'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const SNOOZE_IN_MS = 60 * 60 * 1000

type ConsultationRow = Pick<
  Tables<'consultas'>,
  | 'id'
  | 'paciente_id'
  | 'medico'
  | 'especialidade'
  | 'data_hora'
  | 'status'
  | 'lembrete_app'
>

type ExamRow = Pick<
  Tables<'exames'>,
  | 'id'
  | 'paciente_id'
  | 'nome_exame'
  | 'data_hora'
  | 'status'
  | 'lembrete_app'
  | 'preparo'
>

export interface ReminderData {
  consultations: ConsultationReminderSource[]
  exams: ExamReminderSource[]
  preferences: Map<string, Tables<'consultas'>['lembrete_app']>
  dismissed: ReminderDismissal[]
}

export interface ReminderHistoryItem extends ReminderDismissal {
  id: string
  title: string
  patientId: string | null
  eventAt: string | null
  eventExists: boolean
  lido_em: string
}

export type ReminderSettings = Pick<
  Tables<'configuracoes'>,
  | 'email_lembretes_ativo'
  | 'email_destino'
  | 'horario_lembrete'
  | 'notificacoes_ativas'
  | 'template_whatsapp'
>

export type EmailReminderSent = Pick<
  Tables<'lembretes_email_enviados'>,
  'data_hora_evento' | 'enviado_em' | 'janela' | 'tipo_evento'
>

function assertQuerySuccess(
  error: { message: string } | null,
  message: string,
) {
  if (error) throw new Error(message)
}

export async function getReminderData(
  userId: string,
  now: Date,
): Promise<ReminderData> {
  const client = getSupabaseClient()
  const start = now.toISOString()
  const end = new Date(now.getTime() + 7 * DAY_IN_MS).toISOString()

  const [consultationsResult, examsResult, dismissedResult] = await Promise.all(
    [
      client
        .from('consultas')
        .select(
          'id,paciente_id,medico,especialidade,data_hora,status,lembrete_app',
        )
        .eq('user_id', userId)
        .neq('lembrete_app', 'nenhum')
        .gte('data_hora', start)
        .lte('data_hora', end)
        .order('data_hora', { ascending: true }),
      client
        .from('exames')
        .select(
          'id,paciente_id,nome_exame,data_hora,status,lembrete_app,preparo',
        )
        .eq('user_id', userId)
        .neq('lembrete_app', 'nenhum')
        .gte('data_hora', start)
        .lte('data_hora', end)
        .order('data_hora', { ascending: true }),
      client
        .from('lembretes_dispensados')
        .select('tipo_evento,evento_id,janela,dispensado_ate,lido_em')
        .eq('user_id', userId),
    ],
  )

  assertQuerySuccess(
    consultationsResult.error,
    'Não foi possível carregar os lembretes.',
  )
  assertQuerySuccess(
    examsResult.error,
    'Não foi possível carregar os lembretes.',
  )
  assertQuerySuccess(
    dismissedResult.error,
    'Não foi possível carregar os lembretes.',
  )
  if (!consultationsResult.data || !examsResult.data || !dismissedResult.data) {
    throw new Error('Não foi possível carregar os lembretes.')
  }

  const consultations: ConsultationRow[] = consultationsResult.data
  const exams: ExamRow[] = examsResult.data
  const preferences = new Map<string, Tables<'consultas'>['lembrete_app']>()
  for (const event of consultations) {
    preferences.set(`consulta:${event.id}`, event.lembrete_app)
  }
  for (const event of exams) {
    preferences.set(`exame:${event.id}`, event.lembrete_app)
  }

  return {
    consultations,
    exams,
    preferences,
    dismissed: dismissedResult.data,
  }
}

export async function saveReminderState(
  userId: string,
  reminder: Reminder,
  action: 'read' | 'snooze',
  now: Date,
) {
  const client = getSupabaseClient()
  const { data: existing, error: lookupError } = await client
    .from('lembretes_dispensados')
    .select('id')
    .eq('user_id', userId)
    .eq('tipo_evento', reminder.kind)
    .eq('evento_id', reminder.eventId)
    .eq('janela', reminder.window)

  assertQuerySuccess(lookupError, 'Não foi possível atualizar o lembrete.')

  const update =
    action === 'read'
      ? { lido_em: now.toISOString(), dispensado_ate: null }
      : {
          lido_em: null,
          dispensado_ate: new Date(now.getTime() + SNOOZE_IN_MS).toISOString(),
        }

  if (existing && existing.length > 0) {
    const { error } = await client
      .from('lembretes_dispensados')
      .update(update)
      .eq('user_id', userId)
      .eq('tipo_evento', reminder.kind)
      .eq('evento_id', reminder.eventId)
      .eq('janela', reminder.window)
    assertQuerySuccess(error, 'Não foi possível atualizar o lembrete.')
    return
  }

  const { error } = await client.from('lembretes_dispensados').insert({
    user_id: userId,
    tipo_evento: reminder.kind,
    evento_id: reminder.eventId,
    janela: reminder.window,
    ...update,
  })
  assertQuerySuccess(error, 'Não foi possível atualizar o lembrete.')
}

export async function getReminderHistory(
  userId: string,
): Promise<ReminderHistoryItem[]> {
  const client = getSupabaseClient()
  const { data: dismissed, error } = await client
    .from('lembretes_dispensados')
    .select('id,tipo_evento,evento_id,janela,dispensado_ate,lido_em,user_id')
    .eq('user_id', userId)
    .not('lido_em', 'is', null)
    .order('lido_em', { ascending: false })

  assertQuerySuccess(error, 'Não foi possível carregar o histórico.')
  if (!dismissed) throw new Error('Não foi possível carregar o histórico.')

  const seen = new Set<string>()
  const uniqueDismissed = dismissed.filter((item) => {
    const key = `${item.tipo_evento}:${item.evento_id}:${item.janela}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const consultationIds = uniqueDismissed
    .filter((item) => item.tipo_evento === 'consulta')
    .map((item) => item.evento_id)
  const examIds = uniqueDismissed
    .filter((item) => item.tipo_evento === 'exame')
    .map((item) => item.evento_id)

  const consultations = new Map<
    string,
    { title: string; patientId: string; eventAt: string }
  >()
  const exams = new Map<
    string,
    { title: string; patientId: string; eventAt: string }
  >()

  if (consultationIds.length > 0) {
    const result = await client
      .from('consultas')
      .select('id,paciente_id,medico,data_hora')
      .eq('user_id', userId)
      .in('id', consultationIds)
    assertQuerySuccess(result.error, 'Não foi possível carregar o histórico.')
    if (!result.data) throw new Error('Não foi possível carregar o histórico.')
    for (const event of result.data) {
      consultations.set(event.id, {
        title: event.medico,
        patientId: event.paciente_id,
        eventAt: event.data_hora,
      })
    }
  }

  if (examIds.length > 0) {
    const result = await client
      .from('exames')
      .select('id,paciente_id,nome_exame,data_hora')
      .eq('user_id', userId)
      .in('id', examIds)
    assertQuerySuccess(result.error, 'Não foi possível carregar o histórico.')
    if (!result.data) throw new Error('Não foi possível carregar o histórico.')
    for (const event of result.data) {
      exams.set(event.id, {
        title: event.nome_exame,
        patientId: event.paciente_id,
        eventAt: event.data_hora,
      })
    }
  }

  return uniqueDismissed.map((item) => {
    const event =
      item.tipo_evento === 'consulta'
        ? consultations.get(item.evento_id)
        : exams.get(item.evento_id)
    return {
      ...item,
      lido_em: item.lido_em ?? '',
      title: event?.title ?? 'Compromisso indisponível',
      patientId: event?.patientId ?? null,
      eventAt: event?.eventAt ?? null,
      eventExists: Boolean(event),
    }
  })
}

const emptyReminderSettings: ReminderSettings = {
  email_lembretes_ativo: false,
  email_destino: null,
  horario_lembrete: '09:00:00',
  notificacoes_ativas: false,
  template_whatsapp: null,
}

export async function getReminderSettings(
  userId: string,
): Promise<ReminderSettings> {
  const { data, error } = await getSupabaseClient()
    .from('configuracoes')
    .select(
      'email_lembretes_ativo,email_destino,horario_lembrete,notificacoes_ativas,template_whatsapp',
    )
    .eq('user_id', userId)
    .maybeSingle()

  assertQuerySuccess(
    error,
    'Não foi possível carregar as configurações de lembretes.',
  )
  return data ?? emptyReminderSettings
}

export async function saveReminderSettings(
  userId: string,
  values: ReminderSettingsFormValues,
) {
  const client = getSupabaseClient()
  const payload = {
    email_lembretes_ativo: values.email_lembretes_ativo,
    email_destino: values.email_destino || null,
    horario_lembrete: values.horario_lembrete,
  }
  const { data: existing, error: lookupError } = await client
    .from('configuracoes')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  assertQuerySuccess(
    lookupError,
    'Não foi possível salvar as configurações de lembretes.',
  )

  if (existing) {
    const { error } = await client
      .from('configuracoes')
      .update(payload)
      .eq('user_id', userId)
    assertQuerySuccess(
      error,
      'Não foi possível salvar as configurações de lembretes.',
    )
    return
  }

  const { error } = await client
    .from('configuracoes')
    .insert({ user_id: userId, ...payload })
  assertQuerySuccess(
    error,
    'Não foi possível salvar as configurações de lembretes.',
  )
}

export async function saveBrowserNotificationPreference(
  userId: string,
  active: boolean,
) {
  const client = getSupabaseClient()
  const { data: existing, error: lookupError } = await client
    .from('configuracoes')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  assertQuerySuccess(
    lookupError,
    'Não foi possível salvar a preferência de notificações.',
  )

  if (existing) {
    const { error } = await client
      .from('configuracoes')
      .update({ notificacoes_ativas: active })
      .eq('user_id', userId)
    assertQuerySuccess(
      error,
      'Não foi possível salvar a preferência de notificações.',
    )
    return
  }

  const { error } = await client
    .from('configuracoes')
    .insert({ user_id: userId, notificacoes_ativas: active })
  assertQuerySuccess(
    error,
    'Não foi possível salvar a preferência de notificações.',
  )
}

export async function getSentEmailReminders(
  userId: string,
): Promise<EmailReminderSent[]> {
  const { data, error } = await getSupabaseClient()
    .from('lembretes_email_enviados')
    .select('tipo_evento,data_hora_evento,enviado_em,janela')
    .eq('user_id', userId)
    .order('enviado_em', { ascending: false })

  assertQuerySuccess(error, 'Não foi possível carregar os e-mails enviados.')
  if (!data) throw new Error('Não foi possível carregar os e-mails enviados.')
  return data
}
