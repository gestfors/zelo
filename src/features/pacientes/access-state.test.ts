import { describe, expect, it } from 'vitest'
import {
  canResendPatientInvite,
  canRevokePatientAccess,
  derivePatientAccessState,
  isPatientOnlyAccount,
  mapPatientInviteOutcome,
  patientRedirectPath,
} from './access-state'

describe('derivePatientAccessState', () => {
  it('treats a fresh invite as awaiting acceptance', () => {
    expect(
      derivePatientAccessState({ aceito_em: null, revogado_em: null }),
    ).toBe('aguardando-aceite')
  })

  it('treats an accepted link as active', () => {
    expect(
      derivePatientAccessState({
        aceito_em: '2026-12-22T10:00:00Z',
        revogado_em: null,
      }),
    ).toBe('ativo')
  })

  it('revocation wins over acceptance', () => {
    expect(
      derivePatientAccessState({
        aceito_em: '2026-12-20T10:00:00Z',
        revogado_em: '2026-12-22T10:00:00Z',
      }),
    ).toBe('revogado')
  })

  it('a revoked pending invite is revoked, not awaiting acceptance', () => {
    expect(
      derivePatientAccessState({
        aceito_em: null,
        revogado_em: '2026-12-22T10:00:00Z',
      }),
    ).toBe('revogado')
  })
})

describe('invite management actions', () => {
  it('only resends while awaiting acceptance', () => {
    expect(canResendPatientInvite('aguardando-aceite')).toBe(true)
    expect(canResendPatientInvite('ativo')).toBe(false)
    expect(canResendPatientInvite('revogado')).toBe(false)
  })

  it('revokes pending and active links, not revoked ones', () => {
    expect(canRevokePatientAccess('aguardando-aceite')).toBe(true)
    expect(canRevokePatientAccess('ativo')).toBe(true)
    expect(canRevokePatientAccess('revogado')).toBe(false)
  })
})

describe('isPatientOnlyAccount', () => {
  it('linked non-admin accounts are patient-only in any state', () => {
    expect(
      isPatientOnlyAccount({ isAdmin: false, linkState: 'aguardando-aceite' }),
    ).toBe(true)
    expect(isPatientOnlyAccount({ isAdmin: false, linkState: 'ativo' })).toBe(
      true,
    )
    expect(
      isPatientOnlyAccount({ isAdmin: false, linkState: 'revogado' }),
    ).toBe(true)
  })

  it('accounts without a link keep the family navigation', () => {
    expect(isPatientOnlyAccount({ isAdmin: false, linkState: null })).toBe(
      false,
    )
  })

  it('admins keep the master navigation even if linked as a patient', () => {
    expect(isPatientOnlyAccount({ isAdmin: true, linkState: 'ativo' })).toBe(
      false,
    )
  })
})

describe('patientRedirectPath', () => {
  it('sends an active patient from master routes to the portal', () => {
    for (const pathname of [
      '/',
      '/pacientes',
      '/configuracoes',
      '/consultas',
      '/solicitacoes-pacientes',
    ]) {
      expect(
        patientRedirectPath({ isAdmin: false, linkState: 'ativo', pathname }),
      ).toBe('/paciente')
    }
  })

  it('allows an active patient on the portal', () => {
    expect(
      patientRedirectPath({
        isAdmin: false,
        linkState: 'ativo',
        pathname: '/paciente',
      }),
    ).toBeNull()
  })

  it('sends a pending invite to finish acceptance first', () => {
    expect(
      patientRedirectPath({
        isAdmin: false,
        linkState: 'aguardando-aceite',
        pathname: '/paciente',
      }),
    ).toBe('/convite/aceitar')
    expect(
      patientRedirectPath({
        isAdmin: false,
        linkState: 'aguardando-aceite',
        pathname: '/',
      }),
    ).toBe('/convite/aceitar')
    expect(
      patientRedirectPath({
        isAdmin: false,
        linkState: 'aguardando-aceite',
        pathname: '/convite/aceitar',
      }),
    ).toBeNull()
  })

  it('sends a revoked patient to the portal explanation', () => {
    expect(
      patientRedirectPath({
        isAdmin: false,
        linkState: 'revogado',
        pathname: '/configuracoes',
      }),
    ).toBe('/paciente')
  })

  it('never redirects master or admin accounts', () => {
    expect(
      patientRedirectPath({ isAdmin: false, linkState: null, pathname: '/' }),
    ).toBeNull()
    expect(
      patientRedirectPath({
        isAdmin: true,
        linkState: 'ativo',
        pathname: '/pacientes',
      }),
    ).toBeNull()
  })
})

describe('mapPatientInviteOutcome', () => {
  it('maps a fresh invite and a resend', () => {
    expect(
      mapPatientInviteOutcome({ invited: true, patient_linked: true }),
    ).toBe('invited')
    expect(
      mapPatientInviteOutcome({
        invited: true,
        patient_linked: true,
        resent: true,
      }),
    ).toBe('resent')
  })

  it('maps a reinvite of an existing account as success, not failure', () => {
    expect(
      mapPatientInviteOutcome({
        invited: true,
        patient_linked: true,
        reinvited: true,
      }),
    ).toBe('reinvited')
  })

  it('maps an already accepted link and unconfirmed responses', () => {
    expect(
      mapPatientInviteOutcome({ invited: false, patient_linked: true }),
    ).toBe('already-linked')
    expect(mapPatientInviteOutcome(null)).toBeNull()
    expect(
      mapPatientInviteOutcome({ invited: true, patient_linked: false }),
    ).toBeNull()
  })
})
