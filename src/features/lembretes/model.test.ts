import { describe, expect, it } from 'vitest'
import {
  getActiveReminders,
  getReminderKey,
  type ConsultationReminderSource,
  type ExamReminderSource,
  type ReminderDismissal,
  type ReminderPreference,
} from './model'

const consultation: ConsultationReminderSource = {
  id: 'consultation-1',
  paciente_id: 'patient-1',
  medico: 'Dra. Exemplo',
  especialidade: 'Cardiologia',
  data_hora: '2026-12-10T13:00:00.000Z',
  status: 'agendado',
}

const exam: ExamReminderSource = {
  id: 'exam-1',
  paciente_id: 'patient-1',
  nome_exame: 'Exame de exemplo',
  data_hora: '2026-12-10T13:00:00.000Z',
  status: 'agendado',
  preparo: 'Jejum de 8 horas',
}

function getReminders(
  now: string,
  preference: ReminderPreference,
  options: {
    consultation?: ConsultationReminderSource
    exam?: ExamReminderSource
    dismissed?: ReminderDismissal[]
  } = {},
) {
  const selectedConsultation = options.consultation ?? consultation
  const selectedExam = options.exam ?? exam
  const preferences = new Map<string, ReminderPreference>([
    [`consulta:${selectedConsultation.id}`, preference],
    [`exame:${selectedExam.id}`, preference],
  ])

  return getActiveReminders(
    [selectedConsultation],
    [selectedExam],
    preferences,
    options.dismissed ?? [],
    new Date(now),
  )
}

describe('active reminders', () => {
  it('uses exact, non-overlapping windows for both preferences', () => {
    const atSevenDays = getReminders('2026-12-03T13:00:00.000Z', 'ambos')
    expect(atSevenDays.map((reminder) => reminder.window)).toEqual(['7d', '7d'])

    const atTwentyFourHours = getReminders('2026-12-09T13:00:00.000Z', 'ambos')
    expect(atTwentyFourHours.map((reminder) => reminder.window)).toEqual([
      '24h',
      '24h',
    ])
  })

  it('honors the 7-day and 24-hour boundaries when the São Paulo date changes', () => {
    expect(getReminders('2026-12-03T12:59:59.999Z', '7d')).toHaveLength(0)
    expect(getReminders('2026-12-03T13:00:00.000Z', '7d')).toHaveLength(2)
    expect(getReminders('2026-12-09T12:59:59.999Z', '24h')).toHaveLength(0)
    expect(getReminders('2026-12-09T13:00:00.000Z', '24h')).toHaveLength(2)
  })

  it('keeps the 24-hour boundary correct when the event is near São Paulo midnight', () => {
    const lateLocalAppointment = {
      ...consultation,
      data_hora: '2026-12-10T02:30:00.000Z',
    }

    const beforeWindow = getReminders('2026-12-09T02:29:59.999Z', '24h', {
      consultation: lateLocalAppointment,
    }).find((item) => item.kind === 'consulta')
    const atWindowStart = getReminders('2026-12-09T02:30:00.000Z', '24h', {
      consultation: lateLocalAppointment,
    }).find((item) => item.kind === 'consulta')

    expect(beforeWindow).toBeUndefined()
    expect(atWindowStart?.eventAt).toBe('2026-12-10T02:30:00.000Z')
  })

  it('omits cancelled consultations, past events, and the none preference', () => {
    const cancelled = { ...consultation, status: 'cancelado' }
    const cancelledExam = { ...exam, status: 'cancelado' }
    const past = { ...exam, data_hora: '2026-12-01T13:00:00.000Z' }

    expect(
      getReminders('2026-12-03T13:00:00.000Z', 'ambos', {
        consultation: cancelled,
        exam: past,
      }),
    ).toHaveLength(0)
    expect(
      getReminders('2026-12-03T13:00:00.000Z', 'ambos', {
        exam: cancelledExam,
      }),
    ).toHaveLength(1)
    expect(getReminders('2026-12-03T13:00:00.000Z', 'nenhum')).toHaveLength(0)
  })

  it('suppresses read reminders and restores snoozed reminders after their deadline', () => {
    const read: ReminderDismissal = {
      tipo_evento: 'consulta',
      evento_id: consultation.id,
      janela: '7d',
      lido_em: '2026-12-03T14:00:00.000Z',
      dispensado_ate: null,
    }
    const snoozed: ReminderDismissal = {
      tipo_evento: 'exame',
      evento_id: exam.id,
      janela: '7d',
      lido_em: null,
      dispensado_ate: '2026-12-03T14:00:00.000Z',
    }

    const duringSnooze = getActiveReminders(
      [consultation],
      [exam],
      new Map([
        [`consulta:${consultation.id}`, '7d'],
        [`exame:${exam.id}`, '7d'],
      ]),
      [read, snoozed],
      new Date('2026-12-03T13:30:00.000Z'),
    )
    expect(duringSnooze).toHaveLength(0)

    const afterSnooze = getActiveReminders(
      [consultation],
      [exam],
      new Map([
        [`consulta:${consultation.id}`, '7d'],
        [`exame:${exam.id}`, '7d'],
      ]),
      [read, snoozed],
      new Date('2026-12-03T14:00:00.000Z'),
    )
    expect(afterSnooze.map((item) => item.kind)).toEqual(['exame'])
  })

  it('recalculates after rescheduling and shows exam prep only for 24-hour reminders', () => {
    const rescheduledExam = {
      ...exam,
      data_hora: '2026-12-11T13:00:00.000Z',
    }
    const sevenDayReminder = getReminders('2026-12-04T13:00:00.000Z', '7d', {
      exam: rescheduledExam,
    }).find((item) => item.kind === 'exame')
    expect(sevenDayReminder).toMatchObject({
      eventAt: '2026-12-11T13:00:00.000Z',
      preparation: null,
    })

    const dayBeforeReminder = getReminders('2026-12-10T13:00:00.000Z', '24h', {
      exam: rescheduledExam,
    }).find((item) => item.kind === 'exame')
    expect(dayBeforeReminder?.preparation).toBe('Jejum de 8 horas')
  })

  it('creates stable keys per event and reminder window', () => {
    expect(getReminderKey('consulta', 'event-1', '7d')).toBe(
      'consulta:event-1:7d',
    )
    expect(getReminderKey('consulta', 'event-1', '7d')).not.toBe(
      getReminderKey('consulta', 'event-1', '24h'),
    )
  })
})
