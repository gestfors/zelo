/**
 * Decisão do convite vinculado a um paciente, separada da execução para ser
 * testável sem Supabase. O princípio não muda em nenhum caminho: o vínculo
 * nasce pendente (sem leitura pela RLS) e só ativa quando o paciente aceita
 * pelo link recebido por e-mail.
 *
 * - `already-linked`: já existe vínculo ativo aceito para este paciente e
 *   e-mail; nada a fazer, sem duplicar.
 * - `conflict-patient`: o paciente já tem vínculo (pendente ou ativo) com
 *   outro e-mail.
 * - `conflict-account`: a conta desse e-mail já está vinculada como paciente
 *   de outro perfil.
 * - `resend-invite`: vínculo pendente e conta ainda não confirmou o e-mail;
 *   reenviar o convite do Auth (inviteUserByEmail) funciona.
 * - `send-access-link`: a conta já existe e já confirmou o e-mail (ex.:
 *   acesso revogado e reconvidado, ou convite pendente após o primeiro
 *   clique). O GoTrue recusa um novo inviteUserByEmail para usuário já
 *   registrado, então o caminho é um link de acesso (magic link) enviado
 *   pelo SMTP do Auth para a página de aceite. `createLink` indica que o
 *   vínculo pendente ainda precisa ser criado; `reinvited` distingue o
 *   reconvite de conta existente para a interface.
 * - `invite-new-account`: e-mail sem conta; convite normal do Auth.
 */
export type PatientInviteAction =
  | { kind: 'already-linked' }
  | { kind: 'conflict-patient' }
  | { kind: 'conflict-account' }
  | { kind: 'resend-invite' }
  | { kind: 'send-access-link'; createLink: boolean; reinvited: boolean }
  | { kind: 'invite-new-account' }

export interface PatientInviteDecisionInput {
  /** Vínculo não revogado do paciente, se existir. */
  patientLink: { emailMatches: boolean; accepted: boolean } | null
  /** Conta Auth do e-mail convidado, se já existir. */
  account: {
    emailConfirmed: boolean
    /** Paciente ao qual a conta está vinculada (não revogado), se houver. */
    linkedPatientId: string | null
  } | null
  patientId: string
}

export function decidePatientInvite(
  input: PatientInviteDecisionInput,
): PatientInviteAction {
  const { patientLink, account, patientId } = input

  if (patientLink) {
    if (!patientLink.emailMatches) return { kind: 'conflict-patient' }
    if (patientLink.accepted) return { kind: 'already-linked' }
    // Vínculo pendente para o mesmo e-mail: é reenvio. Se a conta já
    // confirmou o e-mail (clicou no primeiro link, mas não concluiu), o
    // inviteUserByEmail é recusado pelo GoTrue; vai pelo link de acesso.
    if (account?.emailConfirmed) {
      return { kind: 'send-access-link', createLink: false, reinvited: false }
    }
    return { kind: 'resend-invite' }
  }

  if (account) {
    if (account.linkedPatientId && account.linkedPatientId !== patientId) {
      return { kind: 'conflict-account' }
    }
    // Conta existente sem vínculo ativo com este paciente: caso típico do
    // reconvite após revogação. Cria o vínculo pendente e manda o link de
    // acesso; a leitura só volta depois do aceite.
    return { kind: 'send-access-link', createLink: true, reinvited: true }
  }

  return { kind: 'invite-new-account' }
}
