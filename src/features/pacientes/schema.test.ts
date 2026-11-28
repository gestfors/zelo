import { describe, expect, it } from 'vitest'
import { patientSchema } from './schema'

describe('patientSchema', () => {
  it('accepts a patient without a phone number', () => {
    const result = patientSchema.safeParse({
      nome: 'Maria da Silva',
      data_nascimento: '',
      telefone: '',
      convenio: '',
      observacoes: '',
      cor: '#b14333',
    })

    expect(result.success).toBe(true)
  })

  it('rejects invalid dates and phone numbers', () => {
    const result = patientSchema.safeParse({
      nome: 'Maria da Silva',
      data_nascimento: '2024-02-31',
      telefone: '111234',
      convenio: '',
      observacoes: '',
      cor: '#b14333',
    })

    expect(result.success).toBe(false)
  })
})
