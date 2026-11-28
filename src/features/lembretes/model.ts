import type { Tables } from '@/types/database.types'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const WEEK_IN_MS = 7 * DAY_IN_MS

export type ReminderKind = Tables<'lembretes_dispensados'>['tipo_evento']
export type ReminderWindow = Tables<'lembretes_dispensados'>['janela']
export type ReminderPreference = Tables<'consultas'>['lembrete_app']
export type ReminderDismissal = Pick<
  Tables<'lembretes_dispensados'>,
  'dispensado_ate' | 'evento_id' | 'janela' | 'lido_em' | 'tipo_evento'
>

export interface ConsultationReminderSource {
  id: string
  paciente_id: string
  medico: string
  especialidade: string | null
  data_hora: string
  status: string
}

export interface ExamReminderSource {
  id: string
  paciente_id: string
  nome_exame: string
  data_hora: string
  status: string
  preparo: string | null
}

export interface Reminder {
  key: string
  eventId: string
  kind: ReminderKind
  window: ReminderWindow
  eventAt: string
  patientId: string
  title: string
  subtitle: string | null
  preparation: string | null
}

export function getReminderKey(
  kind: ReminderKind,
  eventId: string,
  window: ReminderWindow,
) {
  return `${kind}:${eventId}:${window}`
}

function getWindows(preference: ReminderPreference): ReminderWindow[] {
  switch (preference) {
    case '7d':
      return ['7d']
    case '24h':
      return ['24h']
    case 'ambos':
      return ['7d', '24h']
    case 'nenhum':
      return []
  }
}

function isWithinWindow(
  eventAt: number,
  now: number,
  preference: ReminderPreference,
  window: ReminderWindow,
) {
  if (now >= eventAt) return false

  if (window === '7d') {
    const startsAt = eventAt - WEEK_IN_MS
    const endsAt = preference === 'ambos' ? eventAt - DAY_IN_MS : eventAt

    return now >= startsAt && now < endsAt
  }

  return now >= eventAt - DAY_IN_MS
}

function isDismissed(
  kind: ReminderKind,
  eventId: string,
  window: ReminderWindow,
  now: number,
  dismissed: ReminderDismissal[],
) {
  return dismissed.some((item) => {
    if (
      item.tipo_evento !== kind ||
      item.evento_id !== eventId ||
      item.janela !== window
    ) {
      return false
    }

    if (item.lido_em) return true
    if (!item.dispensado_ate) return false

    const snoozeUntil = Date.parse(item.dispensado_ate)
    return Number.isFinite(snoozeUntil) && snoozeUntil > now
  })
}

export function getActiveReminders(
  consultations: ConsultationReminderSource[],
  exams: ExamReminderSource[],
  preferences: ReadonlyMap<string, ReminderPreference>,
  dismissed: ReminderDismissal[],
  now: Date,
): Reminder[] {
  const nowTime = now.getTime()
  if (!Number.isFinite(nowTime)) return []

  const reminders: Reminder[] = []

  for (const event of consultations) {
    if (event.status === 'cancelado') continue

    const eventTime = Date.parse(event.data_hora)
    const preference = preferences.get(`consulta:${event.id}`)
    if (!Number.isFinite(eventTime) || !preference || eventTime <= nowTime) {
      continue
    }

    for (const window of getWindows(preference)) {
      if (
        !isWithinWindow(eventTime, nowTime, preference, window) ||
        isDismissed('consulta', event.id, window, nowTime, dismissed)
      ) {
        continue
      }

      reminders.push({
        key: getReminderKey('consulta', event.id, window),
        eventId: event.id,
        kind: 'consulta',
        window,
        eventAt: event.data_hora,
        patientId: event.paciente_id,
        title: event.medico,
        subtitle: event.especialidade,
        preparation: null,
      })
    }
  }

  for (const event of exams) {
    if (event.status === 'cancelado') continue

    const eventTime = Date.parse(event.data_hora)
    const preference = preferences.get(`exame:${event.id}`)
    if (!Number.isFinite(eventTime) || !preference || eventTime <= nowTime) {
      continue
    }

    for (const window of getWindows(preference)) {
      if (
        !isWithinWindow(eventTime, nowTime, preference, window) ||
        isDismissed('exame', event.id, window, nowTime, dismissed)
      ) {
        continue
      }

      reminders.push({
        key: getReminderKey('exame', event.id, window),
        eventId: event.id,
        kind: 'exame',
        window,
        eventAt: event.data_hora,
        patientId: event.paciente_id,
        title: event.nome_exame,
        subtitle: null,
        preparation: window === '24h' ? event.preparo : null,
      })
    }
  }

  return reminders.sort(
    (left, right) =>
      Date.parse(left.eventAt) - Date.parse(right.eventAt) ||
      left.kind.localeCompare(right.kind),
  )
}
