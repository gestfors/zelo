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

export const patientCreationSchema = patientSchema
  .extend({
    convidarPaciente: z.boolean(),
    emailPaciente: z.string().trim().max(254).optional(),
  })
  .superRefine((values, context) => {
    if (!values.convidarPaciente) return

    const email = z
      .string()
      .trim()
      .email('Informe um e-mail válido para enviar o convite.')
      .max(254)
      .safeParse(values.emailPaciente ?? '')

    if (!email.success) {
      context.addIssue({
        code: 'custom',
        path: ['emailPaciente'],
        message: 'Informe um e-mail válido para enviar o convite.',
      })
    }
  })

export type PatientFormValues = z.infer<typeof patientSchema>
export type PatientCreationFormValues = z.infer<typeof patientCreationSchema>
