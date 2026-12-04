import { Constants } from '@/types/database.types'
import type { BadgeVariant } from '@/components/ui/badge'
import type { Consultation, EventKind, EventRecord, Exam } from './api'

export const consultationStatusLabels: Record<Consultation['status'], string> =
  {
    agendado: 'Agendada',
    confirmado: 'Confirmada',
    realizado: 'Realizada',
    cancelado: 'Cancelada',
  }

export const examStatusLabels: Record<Exam['status'], string> = {
  agendado: 'Agendado',
  em_preparo: 'Em preparo',
  realizado: 'Realizado',
  aguardando_resultado: 'Aguardando resultado',
  resultado_disponivel: 'Resultado disponível',
  cancelado: 'Cancelado',
}

const consultationStatusVariants: Record<Consultation['status'], BadgeVariant> =
  {
    agendado: 'neutral',
    confirmado: 'info',
    realizado: 'success',
    cancelado: 'error',
  }

const examStatusVariants: Record<Exam['status'], BadgeVariant> = {
  agendado: 'neutral',
  em_preparo: 'info',
  realizado: 'success',
  aguardando_resultado: 'warning',
  resultado_disponivel: 'success',
  cancelado: 'error',
}

export function getStatusInfo(kind: EventKind, value: string) {
  if (kind === 'consulta') {
    const status = Constants.public.Enums.status_consulta.find(
      (item) => item === value,
    )
    return status
      ? {
          label: consultationStatusLabels[status],
          variant: consultationStatusVariants[status],
        }
      : { label: value, variant: 'neutral' as const }
  }

  const status = Constants.public.Enums.status_exame.find(
    (item) => item === value,
  )
  return status
    ? {
        label: examStatusLabels[status],
        variant: examStatusVariants[status],
      }
    : { label: value, variant: 'neutral' as const }
}

export function getEventStatusInfo(event: EventRecord) {
  return getStatusInfo(event.kind, event.record.status)
}

export function getEventTitle(event: EventRecord) {
  return event.kind === 'consulta'
    ? event.record.medico
    : event.record.nome_exame
}

export function getEventSubtitle(event: EventRecord) {
  if (event.kind === 'consulta') {
    return event.record.especialidade || 'Consulta'
  }

  return event.record.medico_solicitante
    ? `Solicitante: ${event.record.medico_solicitante}`
    : 'Exame'
}

export function getEventHref(kind: EventKind, eventId: string) {
  return `/${kind === 'consulta' ? 'consultas' : 'exames'}/${eventId}`
}

export function getEventKindLabel(kind: EventKind) {
  return kind === 'consulta' ? 'Consulta' : 'Exame'
}
