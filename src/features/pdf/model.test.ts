import { describe, expect, it } from 'vitest'
import {
  buildWhatsAppMessage,
  groupPdfEventsByPatient,
  sortPdfEvents,
  summarizePreparation,
  type PdfScheduleEvent,
} from './model'

const events: PdfScheduleEvent[] = [
  {
    id: 'later',
    kind: 'consulta',
    patientId: 'patient-b',
    dateTime: '2026-04-04T15:00:00.000Z',
    title: 'Consulta',
    specialty: 'Cardiologia',
    location: 'Clínica',
    status: 'agendado',
    preparation: null,
  },
  {
    id: 'earlier',
    kind: 'exame',
    patientId: 'patient-a',
    dateTime: '2026-04-02T15:00:00.000Z',
    title: 'Exame',
    specialty: null,
    location: null,
    status: 'realizado',
    preparation: 'Jejum',
  },
]

describe('monthly PDF schedule model', () => {
  it('sorts events chronologically and groups all-patient exports by name', () => {
    expect(sortPdfEvents(events).map((event) => event.id)).toEqual([
      'earlier',
      'later',
    ])
    expect(
      groupPdfEventsByPatient(events, [
        { id: 'patient-b', name: 'Beatriz' },
        { id: 'patient-a', name: 'Ana' },
      ]).map(({ patientName, events: patientEvents }) => [
        patientName,
        patientEvents.map((event) => event.id),
      ]),
    ).toEqual([
      ['Ana', ['earlier']],
      ['Beatriz', ['later']],
    ])
  })

  it('summarizes long exam preparation without adding patient details to WhatsApp', () => {
    expect(summarizePreparation('  Jejum\n por 8 horas  ')).toBe(
      'Jejum por 8 horas',
    )
    expect(summarizePreparation('a'.repeat(250))).toHaveLength(200)
    expect(buildWhatsAppMessage('abril de 2026')).not.toContain('Ana')
    expect(buildWhatsAppMessage('abril de 2026')).toContain(
      'não será anexado automaticamente',
    )
  })
})
