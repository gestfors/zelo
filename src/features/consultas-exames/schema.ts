import { Constants, type Tables } from '@/types/database.types'
import { isValidLocalDateTime } from '@/lib/dates'
import { z } from 'zod'

const requiredText = (message: string) =>
  z.string().trim().min(1, message).max(160)
const optionalText = (max = 2000) => z.string().trim().max(max).optional()
const localDateTime = z
  .string()
  .refine(isValidLocalDateTime, 'Informe uma data e hora válidas.')
const patientId = z.string().uuid('Selecione um paciente.')

export const consultationSchema = z.object({
  paciente_id: patientId,
  medico: requiredText('Informe o médico.'),
  especialidade: optionalText(120),
  local: optionalText(200),
  data_hora: localDateTime,
  status: z.enum(Constants.public.Enums.status_consulta),
  recomendacoes: optionalText(),
  medicamentos: optionalText(),
  proxima_consulta_sugerida: optionalText(500),
  lembrete_app: z.enum(Constants.public.Enums.lembrete_app_pref),
})

export const examSchema = z.object({
  paciente_id: patientId,
  nome_exame: requiredText('Informe o nome do exame.'),
  medico_solicitante: optionalText(160),
  local: optionalText(200),
  data_hora: localDateTime,
  status: z.enum(Constants.public.Enums.status_exame),
  preparo: optionalText(),
  laudo: optionalText(),
  lembrete_app: z.enum(Constants.public.Enums.lembrete_app_pref),
})

export type ConsultationFormValues = z.infer<typeof consultationSchema>
export type ExamFormValues = z.infer<typeof examSchema>
export type Consultation = Tables<'consultas'>
export type Exam = Tables<'exames'>
