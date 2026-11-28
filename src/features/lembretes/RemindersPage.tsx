import { BellRing, Check, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { getEventHref } from '@/features/consultas-exames/event-presentation'
import { usePatients } from '@/features/pacientes/usePatients'
import { formatDateTime } from '@/lib/dates'
import {
  useActiveReminders,
  useReminderHistory,
  useReminderStateAction,
} from './hooks'
import type { Reminder } from './model'
import type { ReminderHistoryItem } from './api'

function getWindowLabel(window: Reminder['window']) {
  return window === '24h' ? 'Até 24 horas' : 'Até 7 dias'
}

function ReminderActions({
  reminder,
  isPending,
  onRead,
  onSnooze,
}: {
  reminder: Reminder
  isPending: boolean
  onRead: () => void
  onSnooze: () => void
}) {
  return (
    <div className="reminder-item__actions">
      <Link
        className="ui-button ui-button--ghost ui-button--small"
        to={getEventHref(reminder.kind, reminder.eventId)}
      >
        Ver detalhes
      </Link>
      <Button
        disabled={isPending}
        onClick={onSnooze}
        size="small"
        variant="outline"
      >
        <Clock3 aria-hidden="true" size={15} />
        Adiar por 1 hora
      </Button>
      <Button
        disabled={isPending}
        onClick={onRead}
        size="small"
        variant="secondary"
      >
        <Check aria-hidden="true" size={15} />
        Marcar como lido
      </Button>
    </div>
  )
}

function ActiveReminder({
  reminder,
  patientName,
  isPending,
  onRead,
  onSnooze,
}: {
  reminder: Reminder
  patientName: string
  isPending: boolean
  onRead: () => void
  onSnooze: () => void
}) {
  return (
    <li className="reminder-item">
      <div className="reminder-item__main">
        <div className="reminder-item__heading">
          <Badge variant={reminder.kind === 'exame' ? 'info' : 'neutral'}>
            {reminder.kind === 'consulta' ? 'Consulta' : 'Exame'}
          </Badge>
          <span className="reminder-window-label">
            {getWindowLabel(reminder.window)}
          </span>
        </div>
        <Link
          className="reminder-item__title"
          to={getEventHref(reminder.kind, reminder.eventId)}
        >
          {reminder.title}
        </Link>
        <p className="reminder-item__details">
          {patientName}
          {reminder.subtitle ? ` · ${reminder.subtitle}` : ''}
        </p>
        <time className="reminder-item__date" dateTime={reminder.eventAt}>
          {formatDateTime(reminder.eventAt)}
        </time>
        {reminder.kind === 'exame' &&
          reminder.window === '24h' &&
          reminder.preparation && (
            <p className="reminder-item__preparation">
              <strong>Preparo:</strong> {reminder.preparation}
            </p>
          )}
      </div>
      <ReminderActions
        isPending={isPending}
        onRead={onRead}
        onSnooze={onSnooze}
        reminder={reminder}
      />
    </li>
  )
}

function HistoryEntry({
  item,
  patientName,
}: {
  item: ReminderHistoryItem
  patientName: string
}) {
  const content = (
    <>
      <span className="reminder-history-item__title">{item.title}</span>
      <span className="reminder-history-item__details">
        {patientName} · {item.tipo_evento === 'consulta' ? 'Consulta' : 'Exame'}{' '}
        · {getWindowLabel(item.janela)}
      </span>
      {item.eventAt && (
        <span className="reminder-history-item__details">
          Compromisso: {formatDateTime(item.eventAt)}
        </span>
      )}
      <time className="reminder-history-item__read" dateTime={item.lido_em}>
        Lido em {formatDateTime(item.lido_em)}
      </time>
    </>
  )

  return (
    <li className="reminder-history-item">
      {item.eventExists ? (
        <Link
          className="reminder-history-item__link"
          to={getEventHref(item.tipo_evento, item.evento_id)}
        >
          {content}
        </Link>
      ) : (
        <div className="reminder-history-item__link">{content}</div>
      )}
    </li>
  )
}

function getPatientName(
  patientId: string | null,
  patientNames: Map<string, string>,
  isLoading: boolean,
  hasError: boolean,
) {
  if (!patientId) return 'Paciente indisponível'
  return (
    patientNames.get(patientId) ??
    (isLoading
      ? 'Carregando paciente…'
      : hasError
        ? 'Paciente indisponível'
        : 'Paciente arquivado')
  )
}

export function RemindersPage() {
  const remindersQuery = useActiveReminders()
  const historyQuery = useReminderHistory()
  const patientsQuery = usePatients()
  const actionMutation = useReminderStateAction()
  const patientNames = new Map(
    (patientsQuery.data ?? []).map((patient) => [patient.id, patient.nome]),
  )

  function runAction(reminder: Reminder, action: 'read' | 'snooze') {
    actionMutation.mutate(
      { reminder, action },
      {
        onSuccess: () => {
          toast.success(
            action === 'read'
              ? 'Lembrete marcado como lido.'
              : 'Lembrete adiado por 1 hora.',
          )
        },
        onError: () => {
          toast.error('Não foi possível atualizar o lembrete. Tente novamente.')
        },
      },
    )
  }

  return (
    <section className="reminder-page">
      <header className="page-heading">
        <h1>Lembretes</h1>
        <p>
          Acompanhe os avisos calculados pelo Zelo enquanto o app está aberto.
        </p>
      </header>

      {patientsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os nomes dos pacientes.</p>
          <Button
            onClick={() => void patientsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      <Card className="reminder-explanation">
        <p>
          As janelas são contadas a partir do horário do compromisso em São
          Paulo. O aviso de 7 dias fica ativo até começar o de 24 horas quando
          ambos estão configurados. Adiar oculta somente este lembrete por 1
          hora; não altera a data do evento.
        </p>
      </Card>

      <section
        aria-labelledby="active-reminders-title"
        className="reminder-section"
      >
        <header className="reminder-section__header">
          <div>
            <h2 id="active-reminders-title">Ativos</h2>
            <p>Você pode abrir os detalhes, adiar ou marcar como lido.</p>
          </div>
          <span className="dashboard-panel__count">
            {remindersQuery.data?.length ?? 0}
          </span>
        </header>

        {remindersQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton-list"
            label="Carregando lembretes"
          >
            <div className="data-skeleton" />
            <div className="data-skeleton" />
            <div className="data-skeleton" />
          </LoadingStatus>
        )}

        {remindersQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar os lembretes ativos.</p>
            <Button
              onClick={() => void remindersQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {remindersQuery.isSuccess && remindersQuery.data.length === 0 && (
          <EmptyState
            description="Novos avisos aparecem quando um compromisso entra no período configurado."
            icon={BellRing}
            title="Nenhum lembrete ativo"
          />
        )}

        {remindersQuery.isSuccess && remindersQuery.data.length > 0 && (
          <Card className="reminder-list-card">
            <ul className="reminder-list">
              {remindersQuery.data.map((reminder) => (
                <ActiveReminder
                  isPending={actionMutation.isPending}
                  key={reminder.key}
                  onRead={() => runAction(reminder, 'read')}
                  onSnooze={() => runAction(reminder, 'snooze')}
                  patientName={getPatientName(
                    reminder.patientId,
                    patientNames,
                    patientsQuery.isLoading,
                    patientsQuery.isError,
                  )}
                  reminder={reminder}
                />
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section
        aria-labelledby="reminder-history-title"
        className="reminder-section"
      >
        <header className="reminder-section__header">
          <div>
            <h2 id="reminder-history-title">Histórico</h2>
            <p>Lembretes que você marcou como lidos.</p>
          </div>
        </header>

        {historyQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton-list"
            label="Carregando histórico"
          >
            <div className="data-skeleton" />
            <div className="data-skeleton" />
          </LoadingStatus>
        )}

        {historyQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar o histórico.</p>
            <Button
              onClick={() => void historyQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {historyQuery.isSuccess && historyQuery.data.length === 0 && (
          <EmptyState
            description="Quando você marcar um lembrete como lido, ele ficará registrado aqui."
            icon={Check}
            title="O histórico está vazio"
          />
        )}

        {historyQuery.isSuccess && historyQuery.data.length > 0 && (
          <Card className="reminder-history-card">
            <ul className="reminder-history-list">
              {historyQuery.data.map((item) => (
                <HistoryEntry
                  item={item}
                  key={item.id}
                  patientName={getPatientName(
                    item.patientId,
                    patientNames,
                    patientsQuery.isLoading,
                    patientsQuery.isError,
                  )}
                />
              ))}
            </ul>
          </Card>
        )}
      </section>
    </section>
  )
}
