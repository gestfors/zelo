import { Constants } from '@/types/database.types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { SelectField } from '@/components/ui/select-field'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateTime } from '@/lib/dates'
import { usePatients } from '@/features/pacientes/usePatients'
import { useReminderSettings } from '@/features/lembretes/hooks'
import { DEFAULT_WHATSAPP_TEMPLATE } from '@/features/whatsapp/model'
import { WhatsAppSendAction } from '@/features/whatsapp/WhatsAppSendAction'
import { useEvent } from './hooks'
import {
  updateEventStatus,
  type Consultation,
  type EventKind,
  type Exam,
} from './api'
import { EventFormDialog } from './EventFormDialog'
import { AttachmentsPanel } from './AttachmentsPanel'
import { EventDeleteAction } from './EventDeleteAction'

interface EventDetailPageProps {
  kind: EventKind
  eventId: string
}

const consultationStatusLabels: Record<Consultation['status'], string> = {
  agendado: 'Agendada',
  confirmado: 'Confirmada',
  realizado: 'Realizada',
  cancelado: 'Cancelada',
}

const examStatusLabels: Record<Exam['status'], string> = {
  agendado: 'Agendado',
  em_preparo: 'Em preparo',
  realizado: 'Realizado',
  aguardando_resultado: 'Aguardando resultado',
  resultado_disponivel: 'Resultado disponível',
  cancelado: 'Cancelado',
}

const consultationStatusVariants: Record<Consultation['status'], BadgeVariant> =
  {
    agendado: 'neutral',
    confirmado: 'info',
    realizado: 'success',
    cancelado: 'error',
  }

const examStatusVariants: Record<Exam['status'], BadgeVariant> = {
  agendado: 'neutral',
  em_preparo: 'info',
  realizado: 'success',
  aguardando_resultado: 'warning',
  resultado_disponivel: 'success',
  cancelado: 'error',
}

function statusLabel(kind: EventKind, value: string) {
  if (kind === 'consulta') {
    const status = Constants.public.Enums.status_consulta.find(
      (item) => item === value,
    )
    return status ? consultationStatusLabels[status] : value
  }
  const status = Constants.public.Enums.status_exame.find(
    (item) => item === value,
  )
  return status ? examStatusLabels[status] : value
}

function statusVariant(kind: EventKind, value: string): BadgeVariant {
  if (kind === 'consulta') {
    const status = Constants.public.Enums.status_consulta.find(
      (item) => item === value,
    )
    return status ? consultationStatusVariants[status] : 'neutral'
  }
  const status = Constants.public.Enums.status_exame.find(
    (item) => item === value,
  )
  return status ? examStatusVariants[status] : 'neutral'
}

function detailFields(kind: EventKind, record: Consultation | Exam) {
  if (kind === 'consulta' && 'medico' in record) {
    return [
      ['Médico', record.medico],
      ['Especialidade', record.especialidade],
      ['Local', record.local],
      ['Recomendações', record.recomendacoes],
      ['Medicamentos', record.medicamentos],
      ['Próxima consulta sugerida', record.proxima_consulta_sugerida],
    ] as const
  }
  if (kind === 'exame' && 'nome_exame' in record) {
    return [
      ['Médico solicitante', record.medico_solicitante],
      ['Local', record.local],
      ['Preparo', record.preparo],
      ['Laudo e observações', record.laudo],
    ] as const
  }
  return []
}

export function EventDetailPage({ eventId, kind }: EventDetailPageProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const eventQuery = useEvent(kind, eventId)
  const patientsQuery = usePatients()
  const settingsQuery = useReminderSettings()
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const record =
    eventQuery.data?.kind === kind ? eventQuery.data.record : undefined
  const patient = patientsQuery.data?.find(
    (item) => item.id === record?.paciente_id,
  )
  const eventRecord =
    eventQuery.data?.kind === kind ? eventQuery.data : undefined

  const statusMutation = useMutation({
    mutationFn: (status: string) => {
      if (!session?.user.id || !record) {
        throw new Error('Sessão indisponível.')
      }
      return updateEventStatus(
        session.user.id,
        kind,
        eventId,
        record.status,
        status,
      )
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', kind] }),
        queryClient.invalidateQueries({ queryKey: ['events', kind] }),
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['reminder-history'] }),
      ])
      if (result.remindersInvalidated) {
        toast.success('Status atualizado.')
      } else {
        toast.error(
          'O status foi atualizado, mas os lembretes não puderam ser recalculados.',
        )
      }
      setIsCancelDialogOpen(false)
    },
    onError: () => {
      toast.error('Não foi possível atualizar o status. Tente novamente.')
      setIsCancelDialogOpen(false)
    },
  })

  const statuses =
    kind === 'consulta'
      ? Constants.public.Enums.status_consulta.map((value) => ({
          value,
          label: consultationStatusLabels[value],
        }))
      : Constants.public.Enums.status_exame.map((value) => ({
          value,
          label: examStatusLabels[value],
        }))

  if (eventQuery.isLoading) {
    return (
      <p aria-live="polite" className="detail-loading">
        Carregando compromisso…
      </p>
    )
  }

  if (eventQuery.isError) {
    return (
      <div className="data-error" role="alert">
        <p>Não foi possível carregar este registro.</p>
        <Button onClick={() => void eventQuery.refetch()} variant="outline">
          Tentar novamente
        </Button>
      </div>
    )
  }

  if (!record) {
    return (
      <EmptyState
        description="O registro pode ter sido removido ou não estar disponível nesta conta."
        title="Registro não encontrado"
        action={
          <Link
            className="ui-button ui-button--outline"
            to={kind === 'consulta' ? '/consultas' : '/exames'}
          >
            Voltar à lista
          </Link>
        }
      />
    )
  }

  const heading =
    kind === 'consulta' && 'medico' in record
      ? `Consulta com ${record.medico}`
      : kind === 'exame' && 'nome_exame' in record
        ? record.nome_exame
        : 'Compromisso'
  const fields = detailFields(kind, record)

  return (
    <section className={`event-detail-page event-detail-page--${kind}`}>
      <Link
        className="back-link"
        to={kind === 'consulta' ? '/consultas' : '/exames'}
      >
        <ArrowLeft aria-hidden="true" size={17} />
        Voltar à lista
      </Link>

      <header className="page-heading data-page-heading event-detail-heading">
        <div>
          <h1>{heading}</h1>
          <p>
            {formatDateTime(record.data_hora)}
            {patient ? ` · ${patient.nome}` : ''}
          </p>
        </div>
        <div className="event-detail-heading__actions">
          <Button onClick={() => setIsEditOpen(true)} variant="outline">
            <Pencil aria-hidden="true" size={17} />
            Editar
          </Button>
          <EventDeleteAction eventId={eventId} kind={kind} />
        </div>
      </header>

      <div className="detail-layout">
        <Card className="detail-card">
          <div className="detail-card__header">
            <div>
              <p className="detail-eyebrow">Status atual</p>
              <Badge variant={statusVariant(kind, record.status)}>
                {statusLabel(kind, record.status)}
              </Badge>
            </div>
            <div className="detail-status-control">
              <SelectField
                label="Atualizar status"
                onChange={(event) => {
                  if (event.target.value === 'cancelado') {
                    setIsCancelDialogOpen(true)
                  } else {
                    statusMutation.mutate(event.target.value)
                  }
                }}
                options={statuses}
                value={record.status}
              />
            </div>
          </div>

          <dl className="detail-fields">
            {fields.map(([label, value]) =>
              value ? (
                <div className="detail-field" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ) : null,
            )}
            <div className="detail-field">
              <dt>Lembrete no app</dt>
              <dd>
                {record.lembrete_app === 'nenhum'
                  ? 'Sem lembrete'
                  : record.lembrete_app === 'ambos'
                    ? '7 dias e 24 horas antes'
                    : record.lembrete_app === '7d'
                      ? '7 dias antes'
                      : '24 horas antes'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="detail-card whatsapp-detail-card">
          <header className="settings-section__header">
            <div>
              <h2>Mensagem para WhatsApp</h2>
              <p>
                Revise a mensagem antes de continuar no WhatsApp. O Zelo não
                confirma o envio.
              </p>
            </div>
          </header>
          {settingsQuery.isLoading && (
            <LoadingStatus
              className="data-skeleton"
              label="Carregando modelo do WhatsApp"
            />
          )}
          {settingsQuery.isError && (
            <div className="data-error" role="alert">
              <p>Não foi possível carregar o modelo da mensagem.</p>
              <Button
                onClick={() => void settingsQuery.refetch()}
                variant="outline"
              >
                Tentar novamente
              </Button>
            </div>
          )}
          {settingsQuery.isSuccess && eventRecord && (
            <WhatsAppSendAction
              event={eventRecord}
              patient={patient}
              patientError={patientsQuery.isError}
              patientLoading={patientsQuery.isLoading}
              showNotice
              template={
                settingsQuery.data.template_whatsapp ??
                DEFAULT_WHATSAPP_TEMPLATE
              }
            />
          )}
        </Card>

        {patientsQuery.isError && (
          <p className="form-note form-note--error" role="alert">
            Não foi possível carregar os dados do paciente associado.
          </p>
        )}

        <AttachmentsPanel eventId={eventId} kind={kind} />
      </div>

      {kind === 'consulta' && 'medico' in record ? (
        <EventFormDialog
          event={record}
          kind="consulta"
          onOpenChange={setIsEditOpen}
          open={isEditOpen}
          patients={patientsQuery.data ?? []}
        />
      ) : kind === 'exame' && 'nome_exame' in record ? (
        <EventFormDialog
          event={record}
          kind="exame"
          onOpenChange={setIsEditOpen}
          open={isEditOpen}
          patients={patientsQuery.data ?? []}
        />
      ) : null}

      <Dialog
        description="Os lembretes desta data serão atualizados."
        footer={
          <>
            <Button
              onClick={() => setIsCancelDialogOpen(false)}
              variant="outline"
            >
              Voltar
            </Button>
            <Button
              loading={statusMutation.isPending}
              onClick={() => {
                statusMutation.mutate('cancelado')
              }}
              variant="destructive"
            >
              Cancelar compromisso
            </Button>
          </>
        }
        onOpenChange={setIsCancelDialogOpen}
        open={isCancelDialogOpen && record.status !== 'cancelado'}
        title="Cancelar compromisso?"
      >
        <p className="dialog-copy">
          O registro será mantido, mas deixará de aparecer como agendado.
        </p>
      </Dialog>
    </section>
  )
}
