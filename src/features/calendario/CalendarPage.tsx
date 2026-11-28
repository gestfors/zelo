import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlaskConical,
  Stethoscope,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { SelectField } from '@/components/ui/select-field'
import { useEvents } from '@/features/consultas-exames/hooks'
import type { EventRecord } from '@/features/consultas-exames/api'
import {
  getEventHref,
  getEventKindLabel,
  getEventStatusInfo,
  getEventSubtitle,
  getEventTitle,
} from '@/features/consultas-exames/event-presentation'
import { usePatients } from '@/features/pacientes/usePatients'
import {
  formatDateWithWeekday,
  formatDateTime,
  formatLocalMonth,
  getLocalMonth,
  getLocalMonthRange,
  getMonthGridDates,
  shiftLocalMonth,
  toDateTimeLocal,
} from '@/lib/dates'

const weekDays = [
  { short: 'Seg', full: 'Segunda-feira' },
  { short: 'Ter', full: 'Terça-feira' },
  { short: 'Qua', full: 'Quarta-feira' },
  { short: 'Qui', full: 'Quinta-feira' },
  { short: 'Sex', full: 'Sexta-feira' },
  { short: 'Sáb', full: 'Sábado' },
  { short: 'Dom', full: 'Domingo' },
]

function getLocalEventDate(event: EventRecord) {
  return toDateTimeLocal(event.record.data_hora).slice(0, 10)
}

function CalendarEventButton({
  event,
  onSelect,
  patientName,
  patientColor,
}: {
  event: EventRecord
  onSelect: (event: EventRecord) => void
  patientName: string
  patientColor?: string
}) {
  const Icon = event.kind === 'consulta' ? Stethoscope : FlaskConical
  const status = getEventStatusInfo(event)

  return (
    <button
      aria-label={`${getEventKindLabel(event.kind)}: ${getEventTitle(event)}, ${patientName}, ${formatDateTime(event.record.data_hora)}, ${status.label}`}
      className="calendar-event-button"
      onClick={() => onSelect(event)}
      type="button"
    >
      <Icon
        aria-hidden="true"
        className="calendar-event-button__icon"
        size={14}
      />
      <span className="calendar-event-button__copy">
        <span className="calendar-event-button__title">
          <span>{getEventTitle(event)}</span>
          <span className="calendar-event-button__kind">
            {getEventKindLabel(event.kind)}
          </span>
        </span>
        <span className="calendar-event-button__patient">
          <span
            aria-hidden="true"
            className="calendar-patient-mark"
            style={{ backgroundColor: patientColor ?? 'var(--sage)' }}
          />
          {patientName}
        </span>
      </span>
    </button>
  )
}

function CalendarEventDetails({
  event,
  patientName,
}: {
  event: EventRecord
  patientName: string
}) {
  const status = getEventStatusInfo(event)

  return (
    <div className="calendar-event-details">
      <Badge variant={status.variant}>{status.label}</Badge>
      <dl>
        <div>
          <dt>Paciente</dt>
          <dd>{patientName}</dd>
        </div>
        <div>
          <dt>Tipo</dt>
          <dd>{getEventKindLabel(event.kind)}</dd>
        </div>
        <div>
          <dt>Data e horário</dt>
          <dd>
            <time dateTime={event.record.data_hora}>
              {formatDateTime(event.record.data_hora)}
            </time>
          </dd>
        </div>
        <div>
          <dt>Detalhe</dt>
          <dd>{getEventSubtitle(event)}</dd>
        </div>
      </dl>
      <Link
        className="ui-button ui-button--outline"
        to={getEventHref(event.kind, event.record.id)}
      >
        Ver detalhes
      </Link>
    </div>
  )
}

export function CalendarPage() {
  const [month, setMonth] = useState(getLocalMonth())
  const [patientId, setPatientId] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null)
  const today = toDateTimeLocal(new Date().toISOString()).slice(0, 10)
  const monthRange = useMemo(() => getLocalMonthRange(month), [month])
  const gridDates = useMemo(() => getMonthGridDates(month), [month])
  const filters = {
    pacienteId: patientId || undefined,
    de: monthRange.startDate,
    ate: monthRange.endDate,
  }
  const consultationsQuery = useEvents('consulta', filters)
  const examsQuery = useEvents('exame', filters)
  const patientsQuery = usePatients()
  const events = useMemo(
    () =>
      [...(consultationsQuery.data ?? []), ...(examsQuery.data ?? [])].sort(
        (left, right) =>
          left.record.data_hora.localeCompare(right.record.data_hora),
      ),
    [consultationsQuery.data, examsQuery.data],
  )
  const patientById = useMemo(
    () =>
      new Map(
        (patientsQuery.data ?? []).map((patient) => [
          patient.id,
          { name: patient.nome, color: patient.cor },
        ]),
      ),
    [patientsQuery.data],
  )
  const eventsByDate = useMemo(() => {
    const groups = new Map<string, EventRecord[]>()
    for (const event of events) {
      const date = getLocalEventDate(event)
      const group = groups.get(date)
      if (group) group.push(event)
      else groups.set(date, [event])
    }
    return groups
  }, [events])
  const agendaDays = useMemo(
    () =>
      [...eventsByDate.entries()].map(([date, dayEvents]) => ({
        date,
        events: dayEvents,
      })),
    [eventsByDate],
  )
  const pdfSearchParams = new URLSearchParams({ mes: month })
  if (patientId) pdfSearchParams.set('paciente', patientId)
  const eventsLoading = consultationsQuery.isLoading || examsQuery.isLoading
  const eventsError = consultationsQuery.isError || examsQuery.isError

  function moveMonth(amount: number) {
    setMonth((current) => shiftLocalMonth(current, amount))
  }

  async function retryEvents() {
    await Promise.all([consultationsQuery.refetch(), examsQuery.refetch()])
  }

  const selectedPatientName = selectedEvent
    ? (patientById.get(selectedEvent.record.paciente_id)?.name ??
      (patientsQuery.isLoading ? 'Carregando paciente…' : 'Paciente arquivado'))
    : ''

  return (
    <section className="calendar-page">
      <header className="page-heading data-page-heading">
        <div>
          <span className="calendar-eyebrow">Visão da família</span>
          <h1>Calendário</h1>
          <p>Consulte os compromissos da família por mês e paciente.</p>
        </div>
        <Link
          className="ui-button ui-button--outline"
          to={`/pdf?${pdfSearchParams.toString()}`}
        >
          <FileText aria-hidden="true" size={18} />
          Abrir PDF do mês
        </Link>
      </header>

      <div className="calendar-toolbar">
        <div
          aria-label="Navegar entre meses"
          className="calendar-month-control"
        >
          <Button
            aria-label="Mês anterior"
            onClick={() => moveMonth(-1)}
            variant="outline"
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </Button>
          <h2>{formatLocalMonth(month)}</h2>
          <Button
            aria-label="Próximo mês"
            onClick={() => moveMonth(1)}
            variant="outline"
          >
            <ChevronRight aria-hidden="true" size={18} />
          </Button>
        </div>
        <SelectField
          disabled={patientsQuery.isLoading}
          label="Filtrar por paciente"
          onChange={(event) => setPatientId(event.target.value)}
          options={(patientsQuery.data ?? []).map((patient) => ({
            value: patient.id,
            label: patient.nome,
          }))}
          placeholder="Todos os pacientes"
          value={patientId}
        />
      </div>

      {patientsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os pacientes para o filtro.</p>
          <Button
            onClick={() => void patientsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {eventsLoading && (
        <LoadingStatus
          className="data-skeleton-list"
          label="Carregando calendário"
        >
          <div className="data-skeleton" />
          <div className="data-skeleton" />
        </LoadingStatus>
      )}

      {eventsError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os compromissos deste mês.</p>
          <Button onClick={() => void retryEvents()} variant="outline">
            Tentar novamente
          </Button>
        </div>
      )}

      {!eventsLoading && !eventsError && (
        <>
          <Card className="calendar-month-view">
            <div className="calendar-weekdays" aria-hidden="true">
              {weekDays.map((day) => (
                <span key={day.short} title={day.full}>
                  {day.short}
                </span>
              ))}
            </div>
            <div className="calendar-month-grid">
              {gridDates.map((date) => {
                const dayEvents = eventsByDate.get(date) ?? []
                const isCurrentMonth = date.startsWith(month)

                return (
                  <div
                    aria-label={`${formatDateWithWeekday(date)}${dayEvents.length ? `, ${dayEvents.length} compromissos` : ''}`}
                    aria-current={date === today ? 'date' : undefined}
                    className={[
                      'calendar-day',
                      !isCurrentMonth && 'calendar-day--outside',
                      date === today && 'calendar-day--today',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    key={date}
                  >
                    <span className="calendar-day__number">
                      {Number(date.slice(-2))}
                    </span>
                    <div className="calendar-day__events">
                      {dayEvents.map((event) => {
                        const patient = patientById.get(
                          event.record.paciente_id,
                        )

                        return (
                          <CalendarEventButton
                            event={event}
                            key={`${event.kind}-${event.record.id}`}
                            onSelect={setSelectedEvent}
                            patientColor={patient?.color}
                            patientName={
                              patient?.name ??
                              (patientsQuery.isLoading
                                ? 'Carregando paciente…'
                                : 'Paciente arquivado')
                            }
                          />
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
            {events.length === 0 && (
              <p className="calendar-month-empty">
                Não há compromissos neste mês para o filtro selecionado.
              </p>
            )}
          </Card>

          <section
            aria-labelledby="calendar-agenda-heading"
            className="calendar-agenda"
          >
            <h2 id="calendar-agenda-heading">
              Agenda de {formatLocalMonth(month)}
            </h2>
            <p className="calendar-agenda__count" role="status">
              {events.length}{' '}
              {events.length === 1
                ? 'compromisso no mês'
                : 'compromissos no mês'}
            </p>
            {agendaDays.length > 0 ? (
              <div className="calendar-agenda__days">
                {agendaDays.map(({ date, events: dayEvents }) => (
                  <section className="calendar-agenda__day" key={date}>
                    <h3>{formatDateWithWeekday(date)}</h3>
                    <ul>
                      {dayEvents.map((event) => {
                        const patient = patientById.get(
                          event.record.paciente_id,
                        )

                        return (
                          <li key={`${event.kind}-${event.record.id}`}>
                            <CalendarEventButton
                              event={event}
                              onSelect={setSelectedEvent}
                              patientColor={patient?.color}
                              patientName={
                                patient?.name ??
                                (patientsQuery.isLoading
                                  ? 'Carregando paciente…'
                                  : 'Paciente arquivado')
                              }
                            />
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <EmptyState
                description="Cadastre consultas ou exames para visualizá-los na agenda deste mês."
                icon={CalendarDays}
                title="Nenhum compromisso neste mês"
              />
            )}
          </section>
        </>
      )}

      <Dialog
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null)
        }}
        open={selectedEvent !== null}
        title={
          selectedEvent
            ? getEventTitle(selectedEvent)
            : 'Detalhes do compromisso'
        }
      >
        {selectedEvent && (
          <CalendarEventDetails
            event={selectedEvent}
            patientName={selectedPatientName}
          />
        )}
      </Dialog>
    </section>
  )
}
