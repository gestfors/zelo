import { MessageCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import type { EventRecord } from '@/features/consultas-exames/api'
import { useEvents } from '@/features/consultas-exames/hooks'
import { useReminderSettings } from '@/features/lembretes/hooks'
import { usePatients } from '@/features/pacientes/usePatients'
import { addLocalDays, formatDateTime, getLocalDate } from '@/lib/dates'
import { DEFAULT_WHATSAPP_TEMPLATE } from './model'
import { WhatsAppSendAction } from './WhatsAppSendAction'

type WhatsAppWindow = 'tomorrow' | 'next-seven-days'

function getEventTitle(event: EventRecord) {
  return event.kind === 'consulta'
    ? event.record.medico
    : event.record.nome_exame
}

function getEventLabel(event: EventRecord) {
  return event.kind === 'consulta' ? 'Consulta' : 'Exame'
}

export function WhatsAppReminderSection() {
  const [selectedWindow, setSelectedWindow] =
    useState<WhatsAppWindow>('tomorrow')
  const [today, setToday] = useState(getLocalDate)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const updateLocalDate = () => {
      const currentDate = getLocalDate()
      setToday((previousDate) =>
        previousDate === currentDate ? previousDate : currentDate,
      )
      setNow(Date.now())
    }

    const intervalId = window.setInterval(updateLocalDate, 60_000)
    document.addEventListener('visibilitychange', updateLocalDate)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', updateLocalDate)
    }
  }, [])

  const filters = useMemo(() => {
    if (selectedWindow === 'tomorrow') {
      const tomorrow = addLocalDays(today, 1)
      return { de: tomorrow, ate: tomorrow }
    }
    return { de: today, ate: addLocalDays(today, 6) }
  }, [selectedWindow, today])

  const consultationsQuery = useEvents('consulta', filters)
  const examsQuery = useEvents('exame', filters)
  const patientsQuery = usePatients()
  const settingsQuery = useReminderSettings()

  const patientNames = useMemo(
    () =>
      new Map(
        (patientsQuery.data ?? []).map((patient) => [patient.id, patient.nome]),
      ),
    [patientsQuery.data],
  )
  const patientsById = useMemo(
    () =>
      new Map(
        (patientsQuery.data ?? []).map((patient) => [patient.id, patient]),
      ),
    [patientsQuery.data],
  )

  const events = useMemo(
    () =>
      [...(consultationsQuery.data ?? []), ...(examsQuery.data ?? [])]
        .filter(
          (event) =>
            event.record.status !== 'cancelado' &&
            Date.parse(event.record.data_hora) >= now,
        )
        .sort((left, right) =>
          left.record.data_hora.localeCompare(right.record.data_hora),
        ),
    [consultationsQuery.data, examsQuery.data, now],
  )

  const eventsHaveError = consultationsQuery.isError || examsQuery.isError
  const isLoading =
    consultationsQuery.isLoading ||
    examsQuery.isLoading ||
    settingsQuery.isLoading
  const hasSettingsError = settingsQuery.isError
  const heading = selectedWindow === 'tomorrow' ? 'Amanhã' : 'Próximos 7 dias'
  const template =
    settingsQuery.data?.template_whatsapp || DEFAULT_WHATSAPP_TEMPLATE

  function retryQueries() {
    void Promise.all([
      consultationsQuery.refetch(),
      examsQuery.refetch(),
      patientsQuery.refetch(),
      settingsQuery.refetch(),
    ])
  }

  return (
    <Card className="dashboard-panel whatsapp-reminders-panel">
      <header className="dashboard-panel__header whatsapp-reminders-header">
        <div>
          <h2>Lembretes para enviar no WhatsApp</h2>
          <p>{heading} · eventos futuros, sem cancelados.</p>
        </div>
        <div className="whatsapp-reminders-header__actions">
          <span
            aria-label={`${events.length} eventos`}
            className="dashboard-panel__count"
          >
            {events.length}
          </span>
          <Button
            onClick={() =>
              setSelectedWindow((current) =>
                current === 'tomorrow' ? 'next-seven-days' : 'tomorrow',
              )
            }
            size="small"
            variant="outline"
          >
            {selectedWindow === 'tomorrow'
              ? 'Ver próximos 7 dias'
              : 'Ver somente amanhã'}
          </Button>
        </div>
      </header>

      <p className="whatsapp-reminders-note">
        Abrir wa.me apenas prepara a conversa; não confirma que a mensagem foi
        enviada. PDF e anexos precisam ser anexados manualmente, se aplicável.
      </p>

      {isLoading && (
        <LoadingStatus
          className="data-skeleton-list"
          label="Carregando eventos"
        >
          <div className="data-skeleton" />
          <div className="data-skeleton" />
        </LoadingStatus>
      )}

      {(eventsHaveError || hasSettingsError) && (
        <div className="data-error" role="alert">
          <p>
            {hasSettingsError
              ? 'Não foi possível carregar o modelo de mensagem.'
              : 'Não foi possível carregar os eventos para WhatsApp.'}
          </p>
          <Button onClick={retryQueries} variant="outline">
            Tentar novamente
          </Button>
        </div>
      )}

      {patientsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os telefones dos pacientes.</p>
          <Button
            onClick={() => void patientsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {!isLoading &&
        !eventsHaveError &&
        !hasSettingsError &&
        events.length === 0 && (
          <EmptyState
            description={
              selectedWindow === 'tomorrow'
                ? 'Não há consultas ou exames futuros para amanhã.'
                : 'Não há consultas ou exames futuros nos próximos 7 dias.'
            }
            icon={MessageCircle}
            title="Nenhuma mensagem para preparar"
          />
        )}

      {!isLoading &&
        !eventsHaveError &&
        !hasSettingsError &&
        events.length > 0 && (
          <ul className="whatsapp-reminder-list">
            {events.map((event) => (
              <li
                className="whatsapp-reminder-event"
                key={`${event.kind}-${event.record.id}`}
              >
                <div className="whatsapp-reminder-event__details">
                  <span className="whatsapp-reminder-event__kind">
                    {getEventLabel(event)}
                  </span>
                  <h3>{getEventTitle(event)}</h3>
                  <p>
                    {patientNames.get(event.record.paciente_id) ??
                      (patientsQuery.isLoading
                        ? 'Carregando paciente…'
                        : 'Paciente indisponível')}
                    {' · '}
                    {formatDateTime(event.record.data_hora)}
                  </p>
                </div>
                <WhatsAppSendAction
                  event={event}
                  patient={patientsById.get(event.record.paciente_id)}
                  patientError={patientsQuery.isError}
                  patientLoading={patientsQuery.isLoading}
                  template={template}
                />
              </li>
            ))}
          </ul>
        )}
    </Card>
  )
}
