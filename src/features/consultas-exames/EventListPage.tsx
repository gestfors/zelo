import { Constants } from '@/types/database.types'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarPlus, FilePlus2, MapPin, Stethoscope } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { SelectField } from '@/components/ui/select-field'
import { TextField } from '@/components/ui/text-field'
import { formatDateTime } from '@/lib/dates'
import { usePatients } from '@/features/pacientes/usePatients'
import type { Patient } from '@/features/pacientes/api'
import { type EventKind, type EventRecord } from './api'
import {
  consultationStatusLabels,
  examStatusLabels,
  getEventHref,
  getEventStatusInfo,
  getEventSubtitle,
  getEventTitle,
} from './event-presentation'
import { EventFormDialog } from './EventFormDialog'
import { EventDeleteAction } from './EventDeleteAction'
import { useEvents } from './hooks'

interface EventListPageProps {
  kind: EventKind
}

function EventSkeleton() {
  return (
    <LoadingStatus
      className="data-skeleton-list"
      label="Carregando compromissos"
    >
      {[0, 1, 2].map((item) => (
        <div className="data-skeleton" key={item} />
      ))}
    </LoadingStatus>
  )
}

export function EventListPage({ kind }: EventListPageProps) {
  const patientsQuery = usePatients()
  const patients = useMemo(() => patientsQuery.data ?? [], [patientsQuery.data])
  const [searchParams, setSearchParams] = useSearchParams()
  const [patientId, setPatientId] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const dateRangeValid = !from || !to || from <= to
  const filters = {
    pacienteId: patientId || undefined,
    status: status || undefined,
    de: from || undefined,
    ate: to || undefined,
  }
  const eventsQuery = useEvents(kind, filters)
  const activePatients = patients.filter((patient) => patient.ativo)
  const isCreateRequested =
    searchParams.get('novo') === '1' &&
    patientsQuery.isSuccess &&
    activePatients.length > 0
  const formOpen = isFormOpen || isCreateRequested
  const patientNames = useMemo(
    () => new Map(patients.map((patient) => [patient.id, patient.nome])),
    [patients],
  )

  const title = kind === 'consulta' ? 'Consultas' : 'Exames'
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
  const titleIcon = kind === 'consulta' ? CalendarPlus : FilePlus2
  const TitleIcon = titleIcon

  function clearFilters() {
    setPatientId('')
    setStatus('')
    setFrom('')
    setTo('')
  }

  function handleFormOpenChange(open: boolean) {
    setIsFormOpen(open)
    if (!open && searchParams.has('novo')) {
      const nextSearchParams = new URLSearchParams(searchParams)
      nextSearchParams.delete('novo')
      setSearchParams(nextSearchParams, { replace: true })
    }
  }

  return (
    <section className={`event-list-page event-list-page--${kind}`}>
      <header className="page-heading data-page-heading">
        <div>
          <span className="event-list-eyebrow">
            {kind === 'consulta' ? 'Agenda da família' : 'Preparo e resultados'}
          </span>
          <h1>{title}</h1>
          <p>
            {kind === 'consulta'
              ? 'Acompanhe horários, profissionais e recomendações.'
              : 'Organize exames, preparo e resultados.'}
          </p>
        </div>
        <Button
          disabled={activePatients.length === 0 || patientsQuery.isLoading}
          onClick={() => setIsFormOpen(true)}
        >
          <TitleIcon aria-hidden="true" size={18} />
          {kind === 'consulta' ? 'Nova consulta' : 'Novo exame'}
        </Button>
      </header>

      <div className="event-filters">
        <SelectField
          label="Paciente"
          onChange={(event) => setPatientId(event.target.value)}
          options={patients.map((patient: Patient) => ({
            value: patient.id,
            label: patient.nome,
          }))}
          placeholder="Todos os pacientes"
          value={patientId}
        />
        <SelectField
          label="Status"
          onChange={(event) => setStatus(event.target.value)}
          options={statuses}
          placeholder="Todos os status"
          value={status}
        />
        <TextField
          label="De"
          max={to || undefined}
          onChange={(event) => setFrom(event.target.value)}
          type="date"
          value={from}
        />
        <TextField
          label="Até"
          min={from || undefined}
          onChange={(event) => setTo(event.target.value)}
          type="date"
          value={to}
        />
        <Button
          className="event-filters__reset"
          onClick={clearFilters}
          disabled={!patientId && !status && !from && !to}
          variant="ghost"
        >
          Limpar filtros
        </Button>
      </div>

      {!dateRangeValid && (
        <p className="form-note form-note--error" role="alert">
          A data final precisa ser igual ou posterior à inicial.
        </p>
      )}

      {patientsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar a lista de pacientes.</p>
          <Button
            onClick={() => void patientsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {activePatients.length === 0 && patientsQuery.isSuccess && (
        <EmptyState
          description="Cadastre ou reative um paciente antes de criar um compromisso."
          icon={Stethoscope}
          title="Nenhum paciente ativo"
          action={
            <Link className="ui-button ui-button--secondary" to="/pacientes">
              Ir para pacientes
            </Link>
          }
        />
      )}

      {dateRangeValid && eventsQuery.isLoading && <EventSkeleton />}

      {dateRangeValid && eventsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar {title.toLocaleLowerCase('pt-BR')}.</p>
          <Button onClick={() => void eventsQuery.refetch()} variant="outline">
            Tentar novamente
          </Button>
        </div>
      )}

      {dateRangeValid &&
        eventsQuery.isSuccess &&
        activePatients.length > 0 &&
        eventsQuery.data.length === 0 && (
          <EmptyState
            description={
              patientId || status || from || to
                ? 'Ajuste os filtros para consultar outros registros.'
                : kind === 'consulta'
                  ? 'Cadastre uma consulta para acompanhar o próximo compromisso.'
                  : 'Cadastre um exame para organizar o preparo e os resultados.'
            }
            icon={TitleIcon}
            title={
              patientId || status || from || to
                ? 'Nenhum resultado encontrado'
                : `Nenhum registro de ${title.toLocaleLowerCase('pt-BR')}`
            }
            action={
              !(patientId || status || from || to) ? (
                <Button onClick={() => setIsFormOpen(true)}>
                  {kind === 'consulta' ? 'Nova consulta' : 'Novo exame'}
                </Button>
              ) : (
                <Button onClick={clearFilters} variant="outline">
                  Limpar filtros
                </Button>
              )
            }
          />
        )}

      {dateRangeValid &&
        eventsQuery.isSuccess &&
        eventsQuery.data.length > 0 && (
          <>
            <p className="event-list__count" role="status">
              {eventsQuery.data.length}{' '}
              {kind === 'consulta'
                ? eventsQuery.data.length === 1
                  ? 'consulta encontrada'
                  : 'consultas encontradas'
                : eventsQuery.data.length === 1
                  ? 'exame encontrado'
                  : 'exames encontrados'}
            </p>
            <div
              aria-label={`Lista de ${title.toLocaleLowerCase('pt-BR')}`}
              className="event-list"
            >
              {eventsQuery.data.map((item) => (
                <EventListItem
                  event={item}
                  key={`${item.kind}-${item.record.id}`}
                  patientName={
                    patientNames.get(item.record.paciente_id) ??
                    'Paciente arquivado'
                  }
                />
              ))}
            </div>
          </>
        )}

      <EventFormDialog
        kind={kind}
        onOpenChange={handleFormOpenChange}
        open={formOpen}
        patients={patients}
      />
    </section>
  )
}

function EventListItem({
  event,
  patientName,
}: {
  event: EventRecord
  patientName: string
}) {
  const status = getEventStatusInfo(event)
  const location = event.record.local

  return (
    <Card className="event-card">
      <div className="event-card__date">
        <time dateTime={event.record.data_hora}>
          {formatDateTime(event.record.data_hora)}
        </time>
      </div>
      <div className="event-card__main">
        <h2>
          <Link to={getEventHref(event.kind, event.record.id)}>
            {getEventTitle(event)}
          </Link>
        </h2>
        <p className="event-card__subtitle">{getEventSubtitle(event)}</p>
        <p className="event-card__meta">
          <span>{patientName}</span>
          {location && (
            <span>
              <MapPin aria-hidden="true" size={14} />
              {location}
            </span>
          )}
        </p>
      </div>
      <div className="event-card__actions">
        <Badge variant={status.variant}>{status.label}</Badge>
        <EventDeleteAction
          compact
          eventId={event.record.id}
          kind={event.kind}
        />
      </div>
    </Card>
  )
}
