import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Mail, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateTime } from '@/lib/dates'
import { revokePatientAccess, type PatientAccessLink } from './access-api'
import { useMasterPatientAccessLinks } from './access-hooks'
import {
  canResendPatientInvite,
  canRevokePatientAccess,
  derivePatientAccessState,
  patientAccessStateLabels,
} from './access-state'
import { invitePatientAccount, type Patient } from './api'

interface PatientAccessManagementProps {
  patients: Patient[]
}

/**
 * Gestão de convites e acessos individuais pelo master.
 *
 * Estados exibidos são derivados de `acessos_pacientes` (aguardando aceite,
 * ativo, revogado). "Convite expirado" não é derivável no cliente: o Supabase
 * Auth não expõe a expiração do link para o front-end, então um convite
 * vencido continua como "aguardando aceite" até ser reenviado ou revogado —
 * reenviar gera um link novo para o mesmo e-mail.
 */
export function PatientAccessManagement({
  patients,
}: PatientAccessManagementProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const isAdmin = session?.user.app_metadata.zelo_role === 'admin'
  const patientIds = useMemo(
    () => patients.map((patient) => patient.id),
    [patients],
  )
  const linksQuery = useMasterPatientAccessLinks(patientIds)
  const [revokeTarget, setRevokeTarget] = useState<PatientAccessLink>()
  const [resendTarget, setResendTarget] = useState<PatientAccessLink>()
  const [resendEmail, setResendEmail] = useState('')

  const patientNameById = useMemo(
    () => new Map(patients.map((patient) => [patient.id, patient.nome])),
    [patients],
  )

  async function invalidateAccessQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['patient-access'] }),
      queryClient.invalidateQueries({ queryKey: ['patient-requests'] }),
    ])
  }

  const revokeMutation = useMutation({
    mutationFn: (link: PatientAccessLink) => revokePatientAccess(link.id),
    onSuccess: async (closedRequests) => {
      await invalidateAccessQueries()
      toast.success(
        closedRequests > 0
          ? `Acesso revogado. ${closedRequests} ${
              closedRequests === 1
                ? 'solicitação pendente foi encerrada'
                : 'solicitações pendentes foram encerradas'
            }.`
          : 'Acesso revogado.',
      )
      setRevokeTarget(undefined)
    },
    onError: () => {
      toast.error('Não foi possível revogar o acesso. Tente novamente.')
    },
  })

  const resendMutation = useMutation({
    mutationFn: (input: { link: PatientAccessLink; email: string }) =>
      invitePatientAccount(input.link.paciente_id, input.email),
    onSuccess: async (result) => {
      await invalidateAccessQueries()
      toast.success(
        result === 'already-linked'
          ? 'Este paciente já aceitou o convite e tem acesso ativo.'
          : result === 'reinvited'
            ? 'Link de acesso enviado para a conta existente do paciente.'
            : 'Convite reenviado para o paciente.',
      )
      setResendTarget(undefined)
      setResendEmail('')
    },
    onError: () => {
      toast.error(
        'Não foi possível reenviar o convite. Confira o e-mail e tente novamente.',
      )
    },
  })

  function handleResend(link: PatientAccessLink) {
    if (link.email_convidado) {
      resendMutation.mutate({ link, email: link.email_convidado })
      return
    }
    setResendEmail('')
    setResendTarget(link)
  }

  const links = linksQuery.data ?? []

  return (
    <section
      aria-labelledby="patient-access-management-title"
      className="patient-access-management"
    >
      <header className="patient-portal-section-heading">
        <h2 id="patient-access-management-title">
          Convites e acessos individuais
        </h2>
        <p>
          Quem foi convidado a consultar o próprio perfil, em que estado está o
          convite e como revogar o acesso. O paciente só passa a ler os dados
          depois de aceitar o convite e definir a própria senha.
        </p>
      </header>

      {linksQuery.isLoading && (
        <LoadingStatus
          className="data-skeleton-list"
          label="Carregando convites e acessos"
        >
          <div className="data-skeleton" />
        </LoadingStatus>
      )}

      {linksQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os convites e acessos.</p>
          <Button onClick={() => void linksQuery.refetch()} variant="outline">
            Tentar novamente
          </Button>
        </div>
      )}

      {linksQuery.isSuccess && links.length === 0 && (
        <EmptyState
          description="Nenhum paciente foi convidado ainda. Para convidar, edite o paciente e marque a opção de acesso individual."
          title="Nenhum convite enviado"
        />
      )}

      {linksQuery.isSuccess && links.length > 0 && (
        <div className="patient-access-management__list">
          {links.map((link) => {
            const state = derivePatientAccessState(link)
            const stateLabel = patientAccessStateLabels[state]
            const patientName =
              patientNameById.get(link.paciente_id) ?? 'Paciente'

            return (
              <Card className="patient-access-management__card" key={link.id}>
                <div className="patient-access-management__main">
                  <div className="patient-card__name-row">
                    <h3>{patientName}</h3>
                    <Badge variant={stateLabel.variant}>
                      {stateLabel.label}
                    </Badge>
                  </div>
                  <p className="patient-card__meta">
                    {link.email_convidado
                      ? `Convite para ${link.email_convidado}`
                      : 'E-mail do convite não registrado'}
                    {` · enviado em ${formatDateTime(link.criado_em)}`}
                    {link.aceito_em &&
                      ` · aceito em ${formatDateTime(link.aceito_em)}`}
                    {link.revogado_em &&
                      ` · revogado em ${formatDateTime(link.revogado_em)}`}
                  </p>
                  {state === 'aguardando-aceite' && (
                    <p className="patient-card__meta">
                      Sem leitura dos dados até o aceite. Se o link do e-mail
                      tiver vencido, reenvie o convite para gerar um novo.
                    </p>
                  )}
                </div>
                <div className="patient-card__actions">
                  {canResendPatientInvite(state) && isAdmin && (
                    <Button
                      aria-label={`Reenviar convite de ${patientName}`}
                      loading={
                        resendMutation.isPending &&
                        resendMutation.variables?.link.id === link.id
                      }
                      onClick={() => handleResend(link)}
                      size="small"
                      variant="outline"
                    >
                      <Mail aria-hidden="true" size={16} />
                      Reenviar convite
                    </Button>
                  )}
                  {canRevokePatientAccess(state) && (
                    <Button
                      aria-label={`Revogar acesso de ${patientName}`}
                      onClick={() => setRevokeTarget(link)}
                      size="small"
                      variant="ghost"
                    >
                      <ShieldOff aria-hidden="true" size={16} />
                      Revogar acesso
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog
        description="O paciente perde imediatamente a leitura do perfil e da agenda. Solicitações pendentes dele serão encerradas como não aprovadas."
        footer={
          <>
            <Button
              disabled={revokeMutation.isPending}
              onClick={() => setRevokeTarget(undefined)}
              variant="outline"
            >
              Voltar
            </Button>
            <Button
              loading={revokeMutation.isPending}
              onClick={() => {
                if (revokeTarget) revokeMutation.mutate(revokeTarget)
              }}
              variant="destructive"
            >
              Revogar acesso
            </Button>
          </>
        }
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(undefined)
        }}
        open={Boolean(revokeTarget)}
        title="Revogar acesso do paciente?"
      >
        <p className="dialog-copy">
          {revokeTarget
            ? `${patientNameById.get(revokeTarget.paciente_id) ?? 'Paciente'}${
                revokeTarget.email_convidado
                  ? ` · ${revokeTarget.email_convidado}`
                  : ''
              }`
            : ''}
        </p>
        <p className="dialog-copy">
          Os dados oficiais não são apagados e continuam sob seu controle. Para
          devolver o acesso depois, será preciso enviar um novo convite.
        </p>
      </Dialog>

      <Dialog
        description="Este convite antigo não tem o e-mail registrado. Informe o e-mail do paciente para reenviar."
        footer={
          <>
            <Button
              disabled={resendMutation.isPending}
              onClick={() => setResendTarget(undefined)}
              variant="outline"
            >
              Voltar
            </Button>
            <Button
              disabled={!resendEmail.trim()}
              loading={resendMutation.isPending}
              onClick={() => {
                if (resendTarget) {
                  resendMutation.mutate({
                    link: resendTarget,
                    email: resendEmail.trim(),
                  })
                }
              }}
            >
              Reenviar convite
            </Button>
          </>
        }
        onOpenChange={(open) => {
          if (!open) setResendTarget(undefined)
        }}
        open={Boolean(resendTarget)}
        title="Reenviar convite"
      >
        <TextField
          autoComplete="email"
          label="E-mail do paciente"
          maxLength={254}
          onChange={(event) => setResendEmail(event.target.value)}
          placeholder="paciente@exemplo.com"
          type="email"
          value={resendEmail}
        />
      </Dialog>
    </section>
  )
}
