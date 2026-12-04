export interface InviteRequest {
  email: string
  patientId?: string
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseInviteRequest(value: unknown): InviteRequest | null {
  if (typeof value !== 'object' || value === null || !('email' in value)) {
    return null
  }

  const body = value as Record<string, unknown>
  if (typeof body.email !== 'string') return null

  const email = body.email.trim()
  if (email.length > 254 || !emailPattern.test(email)) return null

  if (!('patient_id' in body)) return { email }
  if (
    typeof body.patient_id !== 'string' ||
    !uuidPattern.test(body.patient_id)
  ) {
    return null
  }

  return { email, patientId: body.patient_id }
}
