import {
  formatDateWithWeekday,
  formatLocalTime,
  toDateTimeLocal,
} from '@/lib/dates'
import { isValidBrazilianPhone } from '@/lib/phone'
import type { EventRecord } from '@/features/consultas-exames/api'

export const WHATSAPP_TEMPLATE_VARIABLES = [
  'paciente',
  'tipo',
  'medico',
  'especialidade',
  'exame',
  'data',
  'hora',
  'local',
  'preparo',
] as const

export type WhatsAppTemplateVariable =
  (typeof WHATSAPP_TEMPLATE_VARIABLES)[number]

export type WhatsAppTemplateData = Record<WhatsAppTemplateVariable, string>

export const DEFAULT_WHATSAPP_TEMPLATE = `Olá! Lembrete de {tipo} para {paciente}.

Médico: {medico}
Especialidade: {especialidade}
Exame: {exame}
Data: {data} às {hora}
Local: {local}
Preparo: {preparo}`

export function isEventRescheduled(
  previousDateTime: string,
  nextDateTime: string,
) {
  return Date.parse(previousDateTime) !== Date.parse(nextDateTime)
}

export function renderWhatsAppTemplate(
  template: string,
  values: WhatsAppTemplateData,
) {
  return template
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .flatMap((line) => {
      let hasMissingValue = false
      const rendered = line.replace(
        /\{([^{}]+)\}/g,
        (_match, variable: string) => {
          const allowedVariable = WHATSAPP_TEMPLATE_VARIABLES.find(
            (candidate) => candidate === variable,
          )
          if (!allowedVariable) {
            hasMissingValue = true
            return ''
          }

          const value = values[allowedVariable].trim()
          if (!value) {
            hasMissingValue = true
            return ''
          }
          return value
        },
      )

      const trimmed = rendered.trim()
      return hasMissingValue || !trimmed ? [] : [trimmed]
    })
    .join('\n')
}

export function getWhatsAppTemplateData(
  event: EventRecord,
  patientName: string,
): WhatsAppTemplateData {
  const localDateTime = toDateTimeLocal(event.record.data_hora)
  const date = localDateTime ? localDateTime.slice(0, 10) : ''
  const isConsultation = event.kind === 'consulta'

  return {
    paciente: patientName,
    tipo: isConsultation ? 'consulta' : 'exame',
    medico: isConsultation
      ? event.record.medico
      : (event.record.medico_solicitante ?? ''),
    especialidade: isConsultation ? (event.record.especialidade ?? '') : '',
    exame: isConsultation ? '' : event.record.nome_exame,
    data: date ? formatDateWithWeekday(date) : '',
    hora: formatLocalTime(event.record.data_hora),
    local: event.record.local ?? '',
    preparo:
      !isConsultation && 'preparo' in event.record
        ? (event.record.preparo ?? '')
        : '',
  }
}

export function createWhatsAppUrl(
  phone: string | null | undefined,
  message: string,
) {
  if (!phone || !isValidBrazilianPhone(phone)) return null

  const digits = phone.replace(/\D/g, '')
  const internationalDigits = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${internationalDigits}?text=${encodeURIComponent(message)}`
}
