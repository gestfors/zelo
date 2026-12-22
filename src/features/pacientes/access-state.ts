import type { BadgeVariant } from '@/components/ui/badge'

/**
 * Ciclo de vida do vínculo em `acessos_pacientes` (estado derivado das
 * colunas, sem coluna de status):
 * - `revogado_em` preenchido -> revogado
 * - `aceito_em` preenchido (e não revogado) -> ativo
 * - caso contrário -> aguardando aceite (convite enviado, sem leitura)
 */
export type PatientAccessState = 'aguardando-aceite' | 'ativo' | 'revogado'

export interface PatientAccessLinkDates {
  aceito_em: string | null
  revogado_em: string | null
}

export function derivePatientAccessState(
  link: PatientAccessLinkDates,
): PatientAccessState {
  if (link.revogado_em) return 'revogado'
  if (link.aceito_em) return 'ativo'
  return 'aguardando-aceite'
}

export const patientAccessStateLabels: Record<
  PatientAccessState,
  { label: string; variant: BadgeVariant }
> = {
  'aguardando-aceite': { label: 'Aguardando aceite', variant: 'warning' },
  ativo: { label: 'Acesso ativo', variant: 'success' },
  revogado: { label: 'Revogado', variant: 'neutral' },
}

/** Reenviar só faz sentido enquanto o convite não foi aceito. */
export function canResendPatientInvite(state: PatientAccessState) {
  return state === 'aguardando-aceite'
}

/** Revogar vale para convite pendente e para acesso já ativo. */
export function canRevokePatientAccess(state: PatientAccessState) {
  return state !== 'revogado'
}

/**
 * Conta de paciente é quem tem vínculo (em qualquer estado) e não é admin.
 * Admin continua master mesmo se um dia for vinculado como paciente de outra
 * conta. Sem vínculo, a conta é uma conta familiar comum (master).
 */
export function isPatientOnlyAccount(input: {
  isAdmin: boolean
  linkState: PatientAccessState | null
}) {
  return !input.isAdmin && input.linkState !== null
}

/**
 * Para onde uma conta de paciente deve ser levada ao tentar abrir uma rota
 * do master. Retorna null quando a navegação é permitida.
 * - aguardando aceite: concluir o convite (definir senha e ativar);
 * - ativo ou revogado: portal do paciente (o portal explica a revogação).
 */
export function patientRedirectPath(input: {
  isAdmin: boolean
  linkState: PatientAccessState | null
  pathname: string
}): string | null {
  if (!isPatientOnlyAccount(input)) return null
  if (input.linkState === 'aguardando-aceite') {
    return input.pathname === '/convite/aceitar' ? null : '/convite/aceitar'
  }
  return input.pathname === '/paciente' ? null : '/paciente'
}

/** Resultado de um convite de paciente, como a interface apresenta. */
export type PatientInviteOutcome =
  'invited' | 'resent' | 'reinvited' | 'already-linked'

export interface PatientInviteResponse {
  invited: boolean
  patient_linked: boolean
  resent?: boolean
  reinvited?: boolean
}

/**
 * Traduz a resposta da Edge Function `convidar-usuario`. Retorna null quando
 * o vínculo não foi confirmado (a interface trata como falha do convite).
 * `reinvited` é o reconvite de uma conta que já existia (ex.: acesso
 * revogado): sucesso, com link de acesso enviado — não é erro.
 */
export function mapPatientInviteOutcome(
  data: PatientInviteResponse | null | undefined,
): PatientInviteOutcome | null {
  if (!data || data.patient_linked !== true) return null
  if (!data.invited) return 'already-linked'
  if (data.reinvited) return 'reinvited'
  return data.resent ? 'resent' : 'invited'
}
