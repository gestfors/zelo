import { describe, expect, it } from 'vitest'
import { consultationSchema, examSchema } from './schema'

const shared = {
  paciente_id: 'dd4a4b40-772a-41f0-a955-6759954cb933',
  data_hora: '2026-07-12T10:30',
  lembrete_app: 'ambos',
}

describe('event schemas', () => {
  it('accepts the real consultation and exam status values', () => {
    expect(
      consultationSchema.safeParse({
        ...shared,
        medico: 'Dra. Ana',
        status: 'confirmado',
      }).success,
    ).toBe(true)

    expect(
      examSchema.safeParse({
        ...shared,
        nome_exame: 'Hemograma',
        status: 'aguardando_resultado',
      }).success,
    ).toBe(true)
  })

  it('accepts cancellation for exams and rejects unknown enum values', () => {
    expect(
      consultationSchema.safeParse({
        ...shared,
        medico: 'Dra. Ana',
        status: 'em_andamento',
      }).success,
    ).toBe(false)

    expect(
      examSchema.safeParse({
        ...shared,
        nome_exame: 'Hemograma',
        status: 'cancelado',
      }).success,
    ).toBe(true)
    expect(
      examSchema.safeParse({
        ...shared,
        nome_exame: 'Hemograma',
        status: 'em_andamento',
      }).success,
    ).toBe(false)
  })
})
