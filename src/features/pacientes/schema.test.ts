import { describe, expect, it } from 'vitest'
import { patientCreationSchema, patientSchema } from './schema'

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

describe('patientCreationSchema', () => {
  const patient = {
    nome: 'Maria da Silva',
    data_nascimento: '',
    telefone: '',
    convenio: '',
    observacoes: '',
    cor: '#b14333',
  }

  it('does not require an email when individual access is not requested', () => {
    expect(
      patientCreationSchema.safeParse({
        ...patient,
        convidarPaciente: false,
        emailPaciente: '',
      }).success,
    ).toBe(true)
  })

  it('requires a valid email when individual access is requested', () => {
    expect(
      patientCreationSchema.safeParse({
        ...patient,
        convidarPaciente: true,
        emailPaciente: '',
      }).success,
    ).toBe(false)
    expect(
      patientCreationSchema.safeParse({
        ...patient,
        convidarPaciente: true,
        emailPaciente: 'invalid',
      }).success,
    ).toBe(false)
    expect(
      patientCreationSchema.safeParse({
        ...patient,
        convidarPaciente: true,
        emailPaciente: 'paciente@example.com',
      }).success,
    ).toBe(true)
  })
})
