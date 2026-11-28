import type { EventKind } from '@/features/consultas-exames/api'

export interface DashboardEvent {
  id: string
  kind: EventKind
  patientId: string
  title: string
  subtitle: string
  dateTime: string
  status: string
}

export interface EventCounts {
  total: number
  realized: number
  pending: number
  cancelled: number
}

export interface DashboardSummary {
  consultas: EventCounts
  exames: EventCounts
}

function isRealized(event: DashboardEvent) {
  if (event.kind === 'consulta') return event.status === 'realizado'

  return event.status === 'realizado' || event.status === 'resultado_disponivel'
}

function countEvents(events: DashboardEvent[], kind: EventKind): EventCounts {
  const matchingEvents = events.filter((event) => event.kind === kind)
  const cancelled = matchingEvents.filter(
    (event) => event.status === 'cancelado',
  ).length
  const realized = matchingEvents.filter(isRealized).length

  return {
    total: matchingEvents.length,
    realized,
    pending: matchingEvents.length - cancelled - realized,
    cancelled,
  }
}

export function getDashboardSummary(
  events: DashboardEvent[],
): DashboardSummary {
  return {
    consultas: countEvents(events, 'consulta'),
    exames: countEvents(events, 'exame'),
  }
}
