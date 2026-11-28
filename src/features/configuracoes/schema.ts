import { z } from 'zod'

const optionalEmailSchema = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z.union([z.literal(''), z.string().email('Informe um e-mail válido.')]),
)

export const reminderSettingsSchema = z.object({
  email_lembretes_ativo: z.boolean(),
  email_destino: optionalEmailSchema,
  horario_lembrete: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe um horário válido.'),
})

export type ReminderSettingsFormInput = z.input<typeof reminderSettingsSchema>
export type ReminderSettingsFormValues = z.output<typeof reminderSettingsSchema>
