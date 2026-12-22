import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, FilePlus2, Pencil, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateOnly, formatDateTime } from '@/lib/dates'
import { PatientEventProposalDialog } from './PatientEventProposalDialog'
import { PatientProfileProposalDialog } from './PatientProfileProposalDialog'
import {
  submitPatientRequest,
  type PatientAccessRequest,
  type PatientConsultation,
  type PatientExam,
  type PatientPortalEvent,
} from './access-api'
import {
  useOwnPatientAccessLink,
  usePatientAccess,
  usePatientPortalEvents,
  usePatientRequests,
} from './access-hooks'

type EventProposalState =
  | { kind: 'consulta'; event?: PatientConsultation }
  | { kind: 'exame'; event?: PatientExam }

const requestStatusLabels: Record<
  PatientAccessRequest['status'],
  { label: string; variant: BadgeVariant }
> = {
  pendente: { label: 'Aguardando aprovação', variant: 'warning' },
  aprovada: { label: 'Aprovada', variant: 'success' },
  rejeitada: { label: 'Não aprovada', variant: 'neutral' },
}

const requestEntityLabels: Record<PatientAccessRequest['entidade'], string> = {
  perfil: 'Perfil',
  consulta: 'Consulta',
  exame: 'Exame',
}

const requestOperationLabels: Record<PatientAccessRequest['operacao'], string> =
  {
    adicionar: 'Inclusão',
    editar: 'Alteração',
    cancelar: 'Cancelamento',
  }

function getEventTitle(event: PatientPortalEvent) {
  return event.kind === 'consulta'
    ? event.record.medico
    : event.record.nome_exame
}

function getEventStatus(event: PatientPortalEvent) {
  const { status } = event.record
  if (status === 'cancelado')
    return { label: 'Cancelado', variant: 'error' as const }

  if (event.kind === 'consulta') {
    return status === 'confirmado'
      ? { label: 'Confirmada', variant: 'info' as const }
      : status === 'realizado'
        ? { label: 'Realizada', variant: 'success' as const }
        : { label: 'Agendada', variant: 'neutral' as const }
  }

  switch (status) {
    case 'em_preparo':
      return { label: 'Em preparo', variant: 'info' as const }
    case 'realizado':
      return { label: 'Realizado', variant: 'success' as const }
    case 'aguardando_resultado':
      return { label: 'Aguardando resultado', variant: 'warning' as const }
    case 'resultado_disponivel':
      return { label: 'Resultado disponível', variant: 'success' as const }
    case 'agendado':
      return { label: 'Agendado', variant: 'neutral' as const }
  }
  return { label: status, variant: 'neutral' as const }
}

function getEventFields(event: PatientPortalEvent) {
  if (event.kind === 'consulta') {
    return [
      ['Especialidade', event.record.especialidade],
      ['Local', event.record.local],
      ['Recomendações', event.record.recomendacoes],
      ['Medicamentos', event.record.medicamentos],
      ['Próxima consulta sugerida', event.record.proxima_consulta_sugerida],
    ] as const
  }

  return [
    ['Médico solicitante', event.record.medico_solicitante],
    ['Local', event.record.local],
    ['Preparo', event.record.preparo],
    ['Laudo e observações', event.record.laudo],
  ] as const
}

function isEventCompleted(event: PatientPortalEvent) {
  return (
    event.record.status === 'realizado' ||
    (event.kind === 'exame' && event.record.status === 'resultado_disponivel')
  )
}

function isPendingForEvent(
  requests: PatientAccessRequest[],
  event: PatientPortalEvent,
) {
  return requests.some(
    (request) =>
      request.status === 'pendente' &&
      request.entidade === event.kind &&
      request.evento_id === event.record.id,
  )
}

function ProfileDetails({
  access,
  onEdit,
  hasPendingEdit,
}: {
  access: NonNullable<ReturnType<typeof usePatientAccess>['data']>
  onEdit: () => void
  hasPendingEdit: boolean
}) {
  const { patient } = access

  return (
    <Card className="patient-portal-profile">
      <header className="settings-section__header">
        <div>
          <h2>Meu perfil</h2>
          <p>As alterações são enviadas ao responsável para aprovação.</p>
        </div>
        <Button
          disabled={hasPendingEdit}
          onClick={onEdit}
          size="small"
          variant="outline"
        >
          <Pencil aria-hidden="true" size={16} />
          {hasPendingEdit ? 'Alteração pendente' : 'Propor alteração'}
        </Button>
      </header>
      <dl className="patient-portal-profile__fields">
        <div>
          <dt>Data de nascimento</dt>
          <dd>
            {patient.data_nascimento
              ? formatDateOnly(patient.data_nascimento)
              : 'Não informada'}
          </dd>
        </div>
        <div>
          <dt>Telefone</dt>
          <dd>{patient.telefone ? `+${patient.telefone}` : 'Não informado'}</dd>
        </div>
        <div>
          <dt>Convênio</dt>
          <dd>{patient.convenio || 'Não informado'}</dd>
        </div>
        <div className="patient-portal-profile__notes">
          <dt>Observações</dt>
          <dd>{patient.observacoes || 'Nenhuma observação cadastrada'}</dd>
        </div>
      </dl>
    </Card>
  )
}

export function PatientPortalPage() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const accessQuery = usePatientAccess()
  const linkQuery = useOwnPatientAccessLink()
  const patientId = accessQuery.data?.patient.id
  const eventsQuery = usePatientPortalEvents(patientId)
  const requestsQuery = usePatientRequests(patientId)
  const [profileDialogOpen, setProfileDialogOpen] = useState(false)
  const [eventProposal, setEventProposal] = useState<EventProposalState>()
  const [cancelTarget, setCancelTarget] = useState<PatientPortalEvent>()

  const pendingProfileEdit = useMemo(
    () =>
      requestsQuery.data?.some(
        (request) =>
          request.entidade === 'perfil' && request.status === 'pendente',
      ) ?? false,
    [requestsQuery.data],
  )

  const cancelMutation = useMutation({
    mutationFn: (event: PatientPortalEvent) =>
      submitPatientRequest({
        patientId: event.record.paciente_id,
        entity: event.kind,
        operation: 'cancelar',
        eventId: event.record.id,
        proposedData: {},
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-requests'] })
      toast.success('Pedido de cancelamento enviado para aprovação.')
      setCancelTarget(undefined)
    },
    onError: () => {
      toast.error(
        'Não foi possível solicitar o cancelamento. Verifique se já existe uma solicitação pendente.',
      )
      setCancelTarget(undefined)
    },
  })

  const isPendingInvite =
    session?.user.user_metadata.zelo_invite_pending === true ||
    linkQuery.data?.state === 'aguardando-aceite'

  if (isPendingInvite) {
    return (
      <EmptyState
        action={
          <Link className="ui-button ui-button--primary" to="/convite/aceitar">
            Concluir meu convite
          </Link>
        }
        description="Conclua a configuração da sua conta para acessar o perfil compartilhado. Até o aceite, nenhum dado fica visível."
        icon={UserRound}
        title="Finalize seu convite"
      />
    )
  }

  if (linkQuery.data?.state === 'revogado') {
    return (
      <EmptyState
        description="O responsável revogou o acesso individual a este perfil. Se isso não era esperado, fale com ele para receber um novo convite."
        icon={UserRound}
        title="Acesso revogado"
      />
    )
  }

  if (accessQuery.isLoading) {
    return (
      <LoadingStatus
        className="data-skeleton-list"
        label="Carregando seu perfil"
      >
        <div className="data-skeleton" />
      </LoadingStatus>
    )
  }

  if (accessQuery.isError) {
    return (
      <div className="data-error" role="alert">
        <p>Não foi possível carregar o perfil compartilhado.</p>
        <Button onClick={() => void accessQuery.refetch()} variant="outline">
          Tentar novamente
        </Button>
      </div>
    )
  }

  if (!accessQuery.data) {
    return (
      <EmptyState
        description="Esta conta não tem um perfil de paciente vinculado."
        icon={UserRound}
        title="Perfil não encontrado"
      />
    )
  }

  const patient = accessQuery.data.patient
  const requests = requestsQuery.data ?? []

  return (
    <section className="patient-portal-page">
      <header className="page-heading data-page-heading">
        <div>
          <span className="patient-page__eyebrow">Acesso individual</span>
          <h1>Meu perfil e agenda</h1>
          <p>
            Consulte seus dados e compromissos. Toda mudança precisa ser
            aprovada pelo responsável pela conta.
          </p>
        </div>
        <div className="patient-portal-page__actions">
          <Button
            onClick={() =>
              setEventProposal({ kind: 'consulta', event: undefined })
            }
          >
            <CalendarPlus aria-hidden="true" size={18} />
            Pedir consulta
          </Button>
          <Button
            onClick={() =>
              setEventProposal({ kind: 'exame', event: undefined })
            }
            variant="secondary"
          >
            <FilePlus2 aria-hidden="true" size={18} />
            Pedir exame
          </Button>
        </div>
      </header>

      <p className="patient-portal-privacy">
        Você pode consultar os detalhes dos compromissos, incluindo preparo e
        resultados. Anexos e PDFs não ficam disponíveis nesta área.
      </p>

      <ProfileDetails
        access={accessQuery.data}
        hasPendingEdit={pendingProfileEdit}
        onEdit={() => setProfileDialogOpen(true)}
      />

      <section aria-labelledby="patient-portal-events-title">
        <header className="patient-portal-section-heading">
          <div>
            <h2 id="patient-portal-events-title">Consultas e exames</h2>
            <p>Agenda vinculada ao seu perfil.</p>
          </div>
        </header>

        {eventsQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton-list"
            label="Carregando consultas e exames"
          >
            {[0, 1].map((item) => (
              <div className="data-skeleton" key={item} />
            ))}
          </LoadingStatus>
        )}

        {eventsQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar suas consultas e exames.</p>
            <Button
              onClick={() => void eventsQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {eventsQuery.isSuccess && eventsQuery.data.length === 0 && (
          <EmptyState
            description="Quando o responsável cadastrar compromissos ou aprovar seus pedidos, eles aparecerão aqui."
            title="Nenhum compromisso cadastrado"
          />
        )}

        {eventsQuery.isSuccess && eventsQuery.data.length > 0 && (
          <div className="patient-portal-events">
            {eventsQuery.data.map((event) => {
              const status = getEventStatus(event)
              const pending = isPendingForEvent(requests, event)
              const canCancel =
                !pending &&
                !isEventCompleted(event) &&
                event.record.status !== 'cancelado'

              return (
                <Card
                  className="patient-portal-event"
                  key={`${event.kind}:${event.record.id}`}
                >
                  <div className="patient-portal-event__header">
                    <div>
                      <p className="patient-portal-event__kind">
                        {event.kind === 'consulta' ? 'Consulta' : 'Exame'}
                      </p>
                      <h3>{getEventTitle(event)}</h3>
                      <p className="patient-portal-event__date">
                        {formatDateTime(event.record.data_hora)}
                      </p>
                    </div>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <dl className="patient-portal-event__fields">
                    {getEventFields(event).map(([label, value]) =>
                      value ? (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ) : null,
                    )}
                    <div>
                      <dt>Lembrete</dt>
                      <dd>
                        {event.record.lembrete_app === 'nenhum'
                          ? 'Sem lembrete'
                          : event.record.lembrete_app === 'ambos'
                            ? '7 dias e 24 horas antes'
                            : event.record.lembrete_app === '7d'
                              ? '7 dias antes'
                              : '24 horas antes'}
                      </dd>
                    </div>
                  </dl>
                  <div className="patient-portal-event__actions">
                    {pending ? (
                      <p role="status">
                        Há um pedido pendente para este evento.
                      </p>
                    ) : event.record.status !== 'cancelado' ? (
                      <Button
                        onClick={() => {
                          if (event.kind === 'consulta') {
                            setEventProposal({
                              kind: 'consulta',
                              event: event.record,
                            })
                          } else {
                            setEventProposal({
                              kind: 'exame',
                              event: event.record,
                            })
                          }
                        }}
                        size="small"
                        variant="outline"
                      >
                        Propor alteração
                      </Button>
                    ) : null}
                    {canCancel && (
                      <Button
                        onClick={() => setCancelTarget(event)}
                        size="small"
                        variant="ghost"
                      >
                        Pedir cancelamento
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="patient-portal-requests-title">
        <header className="patient-portal-section-heading">
          <div>
            <h2 id="patient-portal-requests-title">Meus pedidos</h2>
            <p>Acompanhe o que você enviou ao responsável.</p>
          </div>
        </header>

        {requestsQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton-list"
            label="Carregando seus pedidos"
          >
            <div className="data-skeleton" />
          </LoadingStatus>
        )}

        {requestsQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar o histórico de pedidos.</p>
            <Button
              onClick={() => void requestsQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {requestsQuery.isSuccess && requests.length === 0 && (
          <EmptyState
            description="Os pedidos de alteração de perfil e agenda aparecerão aqui."
            title="Nenhum pedido enviado"
          />
        )}

        {requestsQuery.isSuccess && requests.length > 0 && (
          <div className="patient-portal-requests">
            {requests.map((request) => {
              const status = requestStatusLabels[request.status]
              return (
                <Card className="patient-portal-request" key={request.id}>
                  <div>
                    <h3>
                      {requestOperationLabels[request.operacao]} de{' '}
                      {requestEntityLabels[request.entidade].toLocaleLowerCase(
                        'pt-BR',
                      )}
                    </h3>
                    <p>Enviado em {formatDateTime(request.created_at)}</p>
                    {request.revisado_em && (
                      <p>Revisado em {formatDateTime(request.revisado_em)}</p>
                    )}
                  </div>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <PatientProfileProposalDialog
        onOpenChange={setProfileDialogOpen}
        open={profileDialogOpen}
        patient={patient}
      />
      {eventProposal?.kind === 'consulta' && (
        <PatientEventProposalDialog
          event={eventProposal.event}
          kind="consulta"
          onOpenChange={(open) => {
            if (!open) setEventProposal(undefined)
          }}
          open
          patientId={patient.id}
        />
      )}
      {eventProposal?.kind === 'exame' && (
        <PatientEventProposalDialog
          event={eventProposal.event}
          kind="exame"
          onOpenChange={(open) => {
            if (!open) setEventProposal(undefined)
          }}
          open
          patientId={patient.id}
        />
      )}

      <Dialog
        description="O pedido será enviado ao responsável. O compromisso só será cancelado depois da aprovação."
        footer={
          <>
            <Button
              disabled={cancelMutation.isPending}
              onClick={() => setCancelTarget(undefined)}
              variant="outline"
            >
              Voltar
            </Button>
            <Button
              loading={cancelMutation.isPending}
              onClick={() => {
                if (cancelTarget) cancelMutation.mutate(cancelTarget)
              }}
              variant="destructive"
            >
              Enviar pedido
            </Button>
          </>
        }
        onOpenChange={(open) => {
          if (!open) setCancelTarget(undefined)
        }}
        open={Boolean(cancelTarget)}
        title="Pedir cancelamento?"
      >
        {cancelTarget && (
          <p className="dialog-copy">
            {getEventTitle(cancelTarget)} ·{' '}
            {formatDateTime(cancelTarget.record.data_hora)}
          </p>
        )}
      </Dialog>
    </section>
  )
}
