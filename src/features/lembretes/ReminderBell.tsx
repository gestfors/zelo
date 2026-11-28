import { Bell, Check, Clock3 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { LoadingStatus } from '@/components/ui/loading-status'
import { getEventHref } from '@/features/consultas-exames/event-presentation'
import { usePatients } from '@/features/pacientes/usePatients'
import { formatDateTime } from '@/lib/dates'
import { useActiveReminders, useReminderStateAction } from './hooks'
import type { Reminder } from './model'

function getWindowLabel(window: Reminder['window']) {
  return window === '24h' ? 'Até 24 horas' : 'Até 7 dias'
}

export function ReminderBell() {
  const [isOpen, setIsOpen] = useState(false)
  const [isPageVisible, setIsPageVisible] = useState(
    () => document.visibilityState === 'visible',
  )
  const shownReminderKeys = useRef(new Set<string>())
  const remindersQuery = useActiveReminders()
  const patientsQuery = usePatients()
  const actionMutation = useReminderStateAction()
  const reminders = remindersQuery.data ?? []
  const count = reminders.length
  const patientNames = new Map(
    (patientsQuery.data ?? []).map((patient) => [patient.id, patient.nome]),
  )

  useEffect(() => {
    const updateVisibility = () =>
      setIsPageVisible(document.visibilityState === 'visible')

    document.addEventListener('visibilitychange', updateVisibility)
    return () =>
      document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  useEffect(() => {
    if (!remindersQuery.isSuccess || !isPageVisible) return

    const unseenReminders = reminders.filter(
      (reminder) => !shownReminderKeys.current.has(reminder.key),
    )
    for (const reminder of reminders) {
      shownReminderKeys.current.add(reminder.key)
    }

    if (unseenReminders.length > 0) setIsOpen(true)
  }, [isPageVisible, reminders, remindersQuery.isSuccess])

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
    <>
      <button
        aria-label={
          count > 0 ? `Notificações, ${count} ativas` : 'Notificações'
        }
        className="topbar-mobile-link topbar-reminders-link"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        <Bell aria-hidden="true" size={19} />
        {count > 0 && (
          <span aria-hidden="true" className="reminder-bell-count">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      <Dialog
        description="Avisos dos próximos compromissos da família."
        footer={
          <Link
            className="ui-button ui-button--outline"
            onClick={() => setIsOpen(false)}
            to="/lembretes"
          >
            Ver todos os lembretes
          </Link>
        }
        onOpenChange={setIsOpen}
        open={isOpen}
        title="Notificações"
      >
        <div className="notification-dialog-content">
          {remindersQuery.isLoading && (
            <LoadingStatus
              className="data-skeleton-list"
              label="Carregando notificações"
            >
              <div className="data-skeleton" />
              <div className="data-skeleton" />
            </LoadingStatus>
          )}

          {remindersQuery.isError && (
            <div className="data-error" role="alert">
              <p>Não foi possível carregar as notificações.</p>
              <Button
                onClick={() => void remindersQuery.refetch()}
                variant="outline"
              >
                Tentar novamente
              </Button>
            </div>
          )}

          {remindersQuery.isSuccess && reminders.length === 0 && (
            <div className="notification-dialog-empty">
              <Bell aria-hidden="true" size={22} />
              <div>
                <strong>Nenhuma notificação ativa</strong>
                <p>
                  Novos avisos aparecem conforme os compromissos se aproximam.
                </p>
              </div>
            </div>
          )}

          {remindersQuery.isSuccess && reminders.length > 0 && (
            <ul className="notification-dialog-list">
              {reminders.map((reminder) => (
                <li className="notification-dialog-item" key={reminder.key}>
                  <div className="notification-dialog-item__copy">
                    <div className="notification-dialog-item__meta">
                      <Badge
                        variant={reminder.kind === 'exame' ? 'info' : 'neutral'}
                      >
                        {reminder.kind === 'consulta' ? 'Consulta' : 'Exame'}
                      </Badge>
                      <span>{getWindowLabel(reminder.window)}</span>
                    </div>
                    <Link
                      className="notification-dialog-item__title"
                      onClick={() => setIsOpen(false)}
                      to={getEventHref(reminder.kind, reminder.eventId)}
                    >
                      {reminder.title}
                    </Link>
                    <p>
                      {patientNames.get(reminder.patientId) ??
                        (patientsQuery.isLoading
                          ? 'Carregando paciente…'
                          : patientsQuery.isError
                            ? 'Paciente indisponível'
                            : 'Paciente arquivado')}
                      {reminder.subtitle ? ` · ${reminder.subtitle}` : ''}
                    </p>
                    <time dateTime={reminder.eventAt}>
                      {formatDateTime(reminder.eventAt)}
                    </time>
                  </div>
                  <div className="notification-dialog-item__actions">
                    <Button
                      aria-label="Adiar por 1 hora"
                      disabled={actionMutation.isPending}
                      onClick={() => runAction(reminder, 'snooze')}
                      size="small"
                      variant="ghost"
                    >
                      <Clock3 aria-hidden="true" size={15} />
                      Adiar
                    </Button>
                    <Button
                      aria-label="Marcar como lido"
                      disabled={actionMutation.isPending}
                      onClick={() => runAction(reminder, 'read')}
                      size="small"
                      variant="secondary"
                    >
                      <Check aria-hidden="true" size={15} />
                      Lido
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Dialog>
    </>
  )
}
