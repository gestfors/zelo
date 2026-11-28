import type { Tables } from '@/types/database.types'
import { getLocalMonthRange } from '@/lib/dates'
import { getSupabaseClient } from '@/lib/supabase'
import type { PdfPatient, PdfScheduleEvent } from './model'

type PdfConsultationRow = Pick<
  Tables<'consultas'>,
  | 'id'
  | 'paciente_id'
  | 'data_hora'
  | 'medico'
  | 'especialidade'
  | 'local'
  | 'status'
>

type PdfExamRow = Pick<
  Tables<'exames'>,
  | 'id'
  | 'paciente_id'
  | 'data_hora'
  | 'nome_exame'
  | 'local'
  | 'status'
  | 'preparo'
>

function assertQuerySuccess(
  error: { message: string } | null,
  message: string,
) {
  if (error) throw new Error(message)
}

export async function listPdfPatients(userId: string): Promise<PdfPatient[]> {
  const { data, error } = await getSupabaseClient()
    .from('pacientes')
    .select('id,nome')
    .eq('user_id', userId)
    .order('nome', { ascending: true })

  assertQuerySuccess(error, 'Não foi possível carregar os pacientes.')
  if (!data) throw new Error('Não foi possível carregar os pacientes.')

  return data.map(({ id, nome }) => ({ id, name: nome }))
}

export async function listPdfScheduleEvents(
  userId: string,
  month: string,
  patientId?: string,
): Promise<PdfScheduleEvent[]> {
  const client = getSupabaseClient()
  const range = getLocalMonthRange(month)
  let consultationsQuery = client
    .from('consultas')
    .select('id,paciente_id,data_hora,medico,especialidade,local,status')
    .eq('user_id', userId)
    .gte('data_hora', range.start)
    .lt('data_hora', range.endExclusive)
  let examsQuery = client
    .from('exames')
    .select('id,paciente_id,data_hora,nome_exame,local,status,preparo')
    .eq('user_id', userId)
    .gte('data_hora', range.start)
    .lt('data_hora', range.endExclusive)

  if (patientId) {
    consultationsQuery = consultationsQuery.eq('paciente_id', patientId)
    examsQuery = examsQuery.eq('paciente_id', patientId)
  }

  const [consultationsResult, examsResult] = await Promise.all([
    consultationsQuery.order('data_hora', { ascending: true }),
    examsQuery.order('data_hora', { ascending: true }),
  ])
  assertQuerySuccess(
    consultationsResult.error,
    'Não foi possível carregar as consultas do período.',
  )
  assertQuerySuccess(
    examsResult.error,
    'Não foi possível carregar os exames do período.',
  )
  if (!consultationsResult.data || !examsResult.data) {
    throw new Error('Não foi possível carregar os eventos do período.')
  }

  const consultations: PdfConsultationRow[] = consultationsResult.data
  const exams: PdfExamRow[] = examsResult.data
  const events: PdfScheduleEvent[] = [
    ...consultations.map((record) => ({
      id: record.id,
      kind: 'consulta' as const,
      patientId: record.paciente_id,
      dateTime: record.data_hora,
      title: record.medico,
      specialty: record.especialidade,
      location: record.local,
      status: record.status,
      preparation: null,
    })),
    ...exams.map((record) => ({
      id: record.id,
      kind: 'exame' as const,
      patientId: record.paciente_id,
      dateTime: record.data_hora,
      title: record.nome_exame,
      specialty: null,
      location: record.local,
      status: record.status,
      preparation: record.preparo,
    })),
  ]

  return events.sort((left, right) =>
    left.dateTime.localeCompare(right.dateTime),
  )
}
