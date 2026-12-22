import { decidePatientInvite } from './invite-flow.ts'

const patientId = 'c3c4f032-e6be-4b79-9d51-616470359a7d'
const otherPatientId = 'd4d4f143-e7ce-4c9a-8e5a-1234567890ab'

function expectKind(
  input: Parameters<typeof decidePatientInvite>[0],
  kind: string,
) {
  const action = decidePatientInvite(input)
  if (action.kind !== kind) {
    throw new Error(`Expected ${kind}, got ${action.kind}.`)
  }
  return action
}

Deno.test('new email without account gets a normal invite', () => {
  expectKind(
    { patientLink: null, account: null, patientId },
    'invite-new-account',
  )
})

Deno.test('reinvite after revocation creates pending link and access link', () => {
  const action = expectKind(
    {
      patientLink: null,
      account: { emailConfirmed: true, linkedPatientId: null },
      patientId,
    },
    'send-access-link',
  )
  if (action.kind === 'send-access-link') {
    if (!action.createLink || !action.reinvited) {
      throw new Error('Expected createLink and reinvited to be true.')
    }
  }
})

Deno.test('account linked to another patient conflicts', () => {
  expectKind(
    {
      patientLink: null,
      account: { emailConfirmed: true, linkedPatientId: otherPatientId },
      patientId,
    },
    'conflict-account',
  )
})

Deno.test('accepted link for the same email is already linked', () => {
  expectKind(
    {
      patientLink: { emailMatches: true, accepted: true },
      account: { emailConfirmed: true, linkedPatientId: patientId },
      patientId,
    },
    'already-linked',
  )
})

Deno.test('patient linked to another email conflicts', () => {
  expectKind(
    {
      patientLink: { emailMatches: false, accepted: false },
      account: null,
      patientId,
    },
    'conflict-patient',
  )
})

Deno.test('pending link with unconfirmed account resends the invite', () => {
  expectKind(
    {
      patientLink: { emailMatches: true, accepted: false },
      account: { emailConfirmed: false, linkedPatientId: patientId },
      patientId,
    },
    'resend-invite',
  )
})

Deno.test('pending link with confirmed account uses the access link', () => {
  const action = expectKind(
    {
      patientLink: { emailMatches: true, accepted: false },
      account: { emailConfirmed: true, linkedPatientId: patientId },
      patientId,
    },
    'send-access-link',
  )
  if (action.kind === 'send-access-link') {
    if (action.createLink || action.reinvited) {
      throw new Error('Expected a plain resend without creating a link.')
    }
  }
})
