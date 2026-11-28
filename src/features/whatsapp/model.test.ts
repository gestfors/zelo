import { describe, expect, it } from 'vitest'
import {
  createWhatsAppUrl,
  isEventRescheduled,
  renderWhatsAppTemplate,
  type WhatsAppTemplateData,
} from './model'

const values: WhatsAppTemplateData = {
  paciente: 'Maria da Silva',
  tipo: 'consulta',
  medico: 'Dra. Ana',
  especialidade: 'Cardiologia',
  exame: '',
  data: 'quarta-feira, 2 de dezembro de 2026',
  hora: '10:30',
  local: 'Clínica São José',
  preparo: '',
}

describe('WhatsApp template and links', () => {
  it('detects rescheduling by instant rather than ISO string formatting', () => {
    expect(
      isEventRescheduled('2026-12-02T13:30:00Z', '2026-12-02T13:30:00.000Z'),
    ).toBe(false)
    expect(
      isEventRescheduled('2026-12-02T13:30:00Z', '2026-12-02T14:30:00Z'),
    ).toBe(true)
  })

  it('does not create a link when the phone is missing or invalid', () => {
    expect(createWhatsAppUrl(null, 'Mensagem')).toBeNull()
    expect(createWhatsAppUrl('111234', 'Mensagem')).toBeNull()
  })

  it('strips phone formatting and encodes accents and line breaks', () => {
    const message = 'Olá, Maria!\nConsulta na Clínica São José.'
    const url = createWhatsAppUrl('(11) 99999-1234', message)

    expect(url).toBe(
      'https://wa.me/5511999991234?text=Ol%C3%A1%2C%20Maria!%0AConsulta%20na%20Cl%C3%ADnica%20S%C3%A3o%20Jos%C3%A9.',
    )
    expect(new URL(url ?? '').searchParams.get('text')).toBe(message)
  })

  it('omits empty optional lines and preserves populated template fields', () => {
    const message = renderWhatsAppTemplate(
      'Olá! Lembrete de {tipo} para {paciente}.\nMédico: {medico}\nEspecialidade: {especialidade}\nExame: {exame}\nPreparo: {preparo}',
      values,
    )

    expect(message).toBe(
      'Olá! Lembrete de consulta para Maria da Silva.\nMédico: Dra. Ana\nEspecialidade: Cardiologia',
    )
  })

  it('omits consultation-only and exam-only fields when not applicable', () => {
    const message = renderWhatsAppTemplate(
      'Exame: {exame}\nPreparo: {preparo}\nMédico: {medico}',
      values,
    )

    expect(message).toBe('Médico: Dra. Ana')
  })
})
