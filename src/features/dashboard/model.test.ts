import { describe, expect, it } from 'vitest'
import { getDashboardSummary, type DashboardEvent } from './model'

describe('dashboard monthly summary', () => {
  it('counts completed, pending, and cancelled events using their real statuses', () => {
    const events: DashboardEvent[] = [
      {
        id: 'consultation-1',
        kind: 'consulta',
        patientId: 'patient-1',
        title: 'Consulta',
        subtitle: '',
        dateTime: '2026-11-03T13:00:00.000Z',
        status: 'realizado',
      },
      {
        id: 'consultation-2',
        kind: 'consulta',
        patientId: 'patient-1',
        title: 'Consulta',
        subtitle: '',
        dateTime: '2026-11-05T13:00:00.000Z',
        status: 'agendado',
      },
      {
        id: 'consultation-3',
        kind: 'consulta',
        patientId: 'patient-1',
        title: 'Consulta',
        subtitle: '',
        dateTime: '2026-11-08T13:00:00.000Z',
        status: 'cancelado',
      },
      {
        id: 'exam-1',
        kind: 'exame',
        patientId: 'patient-2',
        title: 'Exame',
        subtitle: '',
        dateTime: '2026-11-04T13:00:00.000Z',
        status: 'resultado_disponivel',
      },
      {
        id: 'exam-2',
        kind: 'exame',
        patientId: 'patient-2',
        title: 'Exame',
        subtitle: '',
        dateTime: '2026-11-06T13:00:00.000Z',
        status: 'aguardando_resultado',
      },
    ]

    expect(getDashboardSummary(events)).toEqual({
      consultas: { total: 3, realized: 1, pending: 1, cancelled: 1 },
      exames: { total: 2, realized: 1, pending: 1, cancelled: 0 },
    })
  })
})
