import { parseInviteRequest } from './validation.ts'

Deno.test('accepts a generic invitation without patient_id', () => {
  const result = parseInviteRequest({ email: '  family@example.com  ' })
  if (
    result?.email !== 'family@example.com' ||
    result.patientId !== undefined
  ) {
    throw new Error('Expected a normalized generic invitation.')
  }
})

Deno.test('accepts a valid patient-linked invitation', () => {
  const patientId = 'c3c4f032-e6be-4b79-9d51-616470359a7d'
  const result = parseInviteRequest({
    email: 'patient@example.com',
    patient_id: patientId,
  })
  if (result?.patientId !== patientId) {
    throw new Error('Expected patient id to be retained.')
  }
})

Deno.test('rejects invalid emails and malformed patient ids', () => {
  if (parseInviteRequest({ email: 'not-an-email' }) !== null) {
    throw new Error('Expected invalid email to be rejected.')
  }
  if (
    parseInviteRequest({
      email: 'patient@example.com',
      patient_id: 'not-a-uuid',
    }) !== null
  ) {
    throw new Error('Expected malformed patient id to be rejected.')
  }
})
