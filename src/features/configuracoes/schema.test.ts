import { describe, expect, it } from 'vitest'
import { reminderSettingsSchema } from './schema'

const validSettings = {
  email_lembretes_ativo: true,
  email_destino: '',
  horario_lembrete: '09:30',
}

describe('reminder email settings schema', () => {
  it('allows an empty destination to use the account login email', () => {
    expect(reminderSettingsSchema.parse(validSettings)).toEqual(validSettings)
  })

  it('trims and accepts a valid destination email', () => {
    expect(
      reminderSettingsSchema.parse({
        ...validSettings,
        email_destino: '  familia@example.com  ',
      }).email_destino,
    ).toBe('familia@example.com')
  })

  it('rejects invalid email addresses and times outside the day', () => {
    expect(() =>
      reminderSettingsSchema.parse({
        ...validSettings,
        email_destino: 'not-an-email',
      }),
    ).toThrow()
    expect(() =>
      reminderSettingsSchema.parse({
        ...validSettings,
        horario_lembrete: '24:00',
      }),
    ).toThrow()
  })
})
