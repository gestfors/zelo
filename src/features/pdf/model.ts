import type { EventKind } from '@/features/consultas-exames/api'

export interface PdfScheduleEvent {
  id: string
  kind: EventKind
  patientId: string
  dateTime: string
  title: string
  specialty: string | null
  location: string | null
  status: string
  preparation: string | null
}

export interface PdfPatient {
  id: string
  name: string
}

export interface PdfPatientGroup {
  patientId: string
  patientName: string
  events: PdfScheduleEvent[]
}

export function sortPdfEvents(events: PdfScheduleEvent[]) {
  return [...events].sort((left, right) =>
    left.dateTime.localeCompare(right.dateTime),
  )
}

export function groupPdfEventsByPatient(
  events: PdfScheduleEvent[],
  patients: PdfPatient[],
): PdfPatientGroup[] {
  const patientNames = new Map(patients.map(({ id, name }) => [id, name]))
  const groups = new Map<string, PdfScheduleEvent[]>()

  for (const event of sortPdfEvents(events)) {
    const patientEvents = groups.get(event.patientId)
    if (patientEvents) patientEvents.push(event)
    else groups.set(event.patientId, [event])
  }

  return [...groups.entries()]
    .map(([patientId, patientEvents]) => ({
      patientId,
      patientName: patientNames.get(patientId) ?? 'Paciente não encontrado',
      events: patientEvents,
    }))
    .sort((left, right) =>
      left.patientName.localeCompare(right.patientName, 'pt-BR'),
    )
}

export function summarizePreparation(value: string | null) {
  if (!value) return ''

  const normalized = value.replace(/\s+/g, ' ').trim()
  const maxLength = 200
  return normalized.length > maxLength
    ? `${normalized.slice(0, maxLength - 1).trimEnd()}…`
    : normalized
}

export function buildWhatsAppMessage(monthLabel: string) {
  return `Olá! Preparei o PDF do mês de ${monthLabel}. O arquivo não será anexado automaticamente; preciso anexá-lo manualmente.`
}
