import { z } from 'zod'
import { isValidDateOnly } from '@/lib/dates'
import { isValidBrazilianPhone } from '@/lib/phone'

export const patientSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome completo.').max(100),
  data_nascimento: z
    .string()
    .optional()
    .refine(
      (value) => !value || isValidDateOnly(value),
      'Informe uma data válida.',
    ),
  telefone: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || isValidBrazilianPhone(value),
      'Informe um telefone brasileiro com DDD válido.',
    ),
  convenio: z.string().trim().max(120).optional(),
  observacoes: z.string().trim().max(2000).optional(),
  cor: z.string().regex(/^#[\da-f]{6}$/i, 'Escolha uma cor válida.'),
})

export type PatientFormValues = z.infer<typeof patientSchema>
