import type { Tables } from '@/types/database.types'
import { getLocalMonthRange } from '@/lib/dates'
import { getSupabaseClient } from '@/lib/supabase'
import type { DashboardEvent } from './model'

type ConsultationRow = Pick<
  Tables<'consultas'>,
  | 'id'
  | 'paciente_id'
  | 'medico'
  | 'especialidade'
  | 'data_hora'
  | 'status'
  | 'recomendacoes'
>

type ExamRow = Pick<
  Tables<'exames'>,
  'id' | 'paciente_id' | 'nome_exame' | 'data_hora' | 'status' | 'laudo'
>

export interface DashboardData {
  monthEvents: DashboardEvent[]
  upcomingEvents: DashboardEvent[]
  consultationsWithoutRecommendations: DashboardEvent[]
  examsAwaitingResult: DashboardEvent[]
  examsWithoutReport: DashboardEvent[]
}

function mapConsultation(record: ConsultationRow): DashboardEvent {
  return {
    id: record.id,
    kind: 'consulta',
    patientId: record.paciente_id,
    title: record.medico,
    subtitle: record.especialidade || 'Consulta',
    dateTime: record.data_hora,
    status: record.status,
  }
}

function mapExam(record: ExamRow): DashboardEvent {
  return {
    id: record.id,
    kind: 'exame',
    patientId: record.paciente_id,
    title: record.nome_exame,
    subtitle: 'Exame',
    dateTime: record.data_hora,
    status: record.status,
  }
}

function assertQuerySuccess(
  error: { message: string } | null,
  message: string,
) {
  if (error) throw new Error(message)
}

export async function getDashboardData(
  userId: string,
  month: string,
): Promise<DashboardData> {
  const client = getSupabaseClient()
  const range = getLocalMonthRange(month)
  const now = new Date()
  const nowIso = now.toISOString()
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const sevenDaysLaterIso = sevenDaysLater.toISOString()
  const queryEnd = new Date(
    Math.max(Date.parse(range.endExclusive), Date.parse(sevenDaysLaterIso)),
  ).toISOString()

  const [
    monthConsultationsResult,
    monthExamsResult,
    completedConsultationsResult,
    pendingResultExamsResult,
  ] = await Promise.all([
    client
      .from('consultas')
      .select(
        'id,paciente_id,medico,especialidade,data_hora,status,recomendacoes',
      )
      .eq('user_id', userId)
      .gte('data_hora', range.start)
      .lt('data_hora', queryEnd)
      .order('data_hora', { ascending: true }),
    client
      .from('exames')
      .select('id,paciente_id,nome_exame,data_hora,status,laudo')
      .eq('user_id', userId)
      .gte('data_hora', range.start)
      .lt('data_hora', queryEnd)
      .order('data_hora', { ascending: true }),
    client
      .from('consultas')
      .select(
        'id,paciente_id,medico,especialidade,data_hora,status,recomendacoes',
      )
      .eq('user_id', userId)
      .eq('status', 'realizado'),
    client
      .from('exames')
      .select('id,paciente_id,nome_exame,data_hora,status,laudo')
      .eq('user_id', userId)
      .in('status', ['aguardando_resultado', 'realizado']),
  ])

  assertQuerySuccess(
    monthConsultationsResult.error,
    'Não foi possível carregar o resumo do mês.',
  )
  assertQuerySuccess(
    monthExamsResult.error,
    'Não foi possível carregar o resumo do mês.',
  )
  assertQuerySuccess(
    completedConsultationsResult.error,
    'Não foi possível carregar os alertas.',
  )
  assertQuerySuccess(
    pendingResultExamsResult.error,
    'Não foi possível carregar os alertas.',
  )

  if (
    !monthConsultationsResult.data ||
    !monthExamsResult.data ||
    !completedConsultationsResult.data ||
    !pendingResultExamsResult.data
  ) {
    throw new Error('Não foi possível carregar os dados do dashboard.')
  }

  const monthConsultations = monthConsultationsResult.data
  const monthExams = monthExamsResult.data
  const completedConsultations = completedConsultationsResult.data
  const pendingResultExams = pendingResultExamsResult.data

  const monthEvents = [
    ...monthConsultations.map(mapConsultation),
    ...monthExams.map(mapExam),
  ]
    .filter(
      (event) =>
        event.dateTime >= range.start && event.dateTime < range.endExclusive,
    )
    .sort((left, right) => left.dateTime.localeCompare(right.dateTime))

  const upcomingEvents = [
    ...monthConsultations.map(mapConsultation),
    ...monthExams.map(mapExam),
  ]
    .filter(
      (event) =>
        event.dateTime >= nowIso &&
        event.dateTime < sevenDaysLaterIso &&
        event.status !== 'cancelado',
    )
    .sort((left, right) => left.dateTime.localeCompare(right.dateTime))

  return {
    monthEvents,
    upcomingEvents,
    consultationsWithoutRecommendations: completedConsultations
      .filter((record) => !record.recomendacoes?.trim())
      .map(mapConsultation),
    examsAwaitingResult: pendingResultExams
      .filter((record) => record.status === 'aguardando_resultado')
      .map(mapExam),
    examsWithoutReport: pendingResultExams
      .filter(
        (record) => record.status === 'realizado' && !record.laudo?.trim(),
      )
      .map(mapExam),
  }
}
