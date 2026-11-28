import { describe, expect, it } from 'vitest'
import { whatsAppTemplateFormSchema, whatsAppTemplateSchema } from './schema'

describe('WhatsApp template schema', () => {
  it('accepts the supported template variables', () => {
    expect(
      whatsAppTemplateSchema.parse(
        'Olá {paciente}: {tipo} em {data} às {hora}.',
      ),
    ).toBe('Olá {paciente}: {tipo} em {data} às {hora}.')
  })

  it('rejects unknown and malformed variables', () => {
    expect(() => whatsAppTemplateSchema.parse('Olá {diagnostico}.')).toThrow()
    expect(() => whatsAppTemplateSchema.parse('Olá {paciente.')).toThrow()
  })

  it('validates the persisted template form field', () => {
    expect(
      whatsAppTemplateFormSchema.parse({
        template_whatsapp: 'Olá {paciente}, seu {tipo} será em {data}.',
      }),
    ).toEqual({
      template_whatsapp: 'Olá {paciente}, seu {tipo} será em {data}.',
    })
    expect(() =>
      whatsAppTemplateFormSchema.parse({
        template_whatsapp: 'Olá {diagnostico}.',
      }),
    ).toThrow()
  })
})
