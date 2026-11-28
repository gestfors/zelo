import { BellRing } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { getEventHref } from '@/features/consultas-exames/event-presentation'
import { usePatients } from '@/features/pacientes/usePatients'
import { formatDateTime } from '@/lib/dates'
import { useActiveReminders } from './hooks'
import type { Reminder } from './model'

function ReminderPreview({
  reminder,
  patientName,
}: {
  reminder: Reminder
  patientName: string
}) {
  return (
    <li className="reminder-preview">
      <Link
        className="reminder-preview__link"
        to={getEventHref(reminder.kind, reminder.eventId)}
      >
        <span className="reminder-preview__title">{reminder.title}</span>
        <span className="reminder-preview__details">
          {patientName} · {formatDateTime(reminder.eventAt)}
        </span>
      </Link>
      <span className="reminder-window-label">
        {reminder.window === '24h' ? 'Até 24 horas' : 'Até 7 dias'}
      </span>
    </li>
  )
}

export function ReminderDashboardSection() {
  const remindersQuery = useActiveReminders()
  const patientsQuery = usePatients()
  const patientNames = new Map(
    (patientsQuery.data ?? []).map((patient) => [patient.id, patient.nome]),
  )
  const reminders = remindersQuery.data ?? []

  return (
    <Card className="dashboard-panel dashboard-reminder-panel">
      <header className="dashboard-panel__header">
        <div>
          <h2>Lembretes ativos</h2>
          <p>Compromissos que estão dentro da janela de aviso.</p>
        </div>
        <span
          aria-label={`${reminders.length} lembretes ativos`}
          className="dashboard-panel__count"
        >
          {reminders.length}
        </span>
      </header>

      {remindersQuery.isLoading && (
        <LoadingStatus
          className="data-skeleton-list"
          label="Carregando lembretes"
        >
          <div className="data-skeleton" />
          <div className="data-skeleton" />
        </LoadingStatus>
      )}

      {remindersQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os lembretes.</p>
          <Button
            onClick={() => void remindersQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {remindersQuery.isSuccess && reminders.length === 0 && (
        <EmptyState
          description="Os próximos avisos aparecerão aqui quando uma consulta ou exame entrar na janela configurada."
          icon={BellRing}
          title="Nenhum lembrete ativo"
        />
      )}

      {remindersQuery.isSuccess && reminders.length > 0 && (
        <>
          <ul className="reminder-preview-list">
            {reminders.slice(0, 3).map((reminder) => (
              <ReminderPreview
                key={reminder.key}
                patientName={
                  patientNames.get(reminder.patientId) ??
                  (patientsQuery.isLoading
                    ? 'Carregando paciente…'
                    : patientsQuery.isError
                      ? 'Paciente indisponível'
                      : 'Paciente arquivado')
                }
                reminder={reminder}
              />
            ))}
          </ul>
          <Link className="reminder-view-all" to="/lembretes">
            Ver todos os lembretes
          </Link>
        </>
      )}
    </Card>
  )
}
