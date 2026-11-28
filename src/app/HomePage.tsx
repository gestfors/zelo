import {
  CalendarPlus,
  CheckCircle2,
  FilePlus2,
  FileText,
  Stethoscope,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import {
  getEventHref,
  getEventKindLabel,
  getStatusInfo,
} from '@/features/consultas-exames/event-presentation'
import type { EventKind } from '@/features/consultas-exames/api'
import { usePatients } from '@/features/pacientes/usePatients'
import {
  getDashboardSummary,
  type DashboardEvent,
} from '@/features/dashboard/model'
import { useDashboard } from '@/features/dashboard/hooks'
import { formatDateTime, formatLocalMonth, getLocalMonth } from '@/lib/dates'

function DashboardEventLink({
  event,
  patientName,
}: {
  event: DashboardEvent
  patientName: string
}) {
  const status = getStatusInfo(event.kind, event.status)

  return (
    <Link
      className="dashboard-event-link"
      to={getEventHref(event.kind, event.id)}
    >
      <span className="dashboard-event-link__main">
        <span className="dashboard-event-link__title">
          {event.title}
          <span className="dashboard-event-link__kind">
            {getEventKindLabel(event.kind)}
          </span>
        </span>
        <span className="dashboard-event-link__details">
          {patientName}
          {event.subtitle !== 'Exame' && event.subtitle !== 'Consulta'
            ? ` · ${event.subtitle}`
            : ''}
        </span>
        <time className="dashboard-event-link__date" dateTime={event.dateTime}>
          {formatDateTime(event.dateTime)}
        </time>
      </span>
      <Badge variant={status.variant}>{status.label}</Badge>
    </Link>
  )
}

function SummaryCounts({
  kind,
  counts,
}: {
  kind: EventKind
  counts: ReturnType<typeof getDashboardSummary>['consultas']
}) {
  return (
    <div className="dashboard-counts">
      <h3>{kind === 'consulta' ? 'Consultas' : 'Exames'}</h3>
      <dl>
        <div>
          <dt>Total</dt>
          <dd>{counts.total}</dd>
        </div>
        <div>
          <dt>Realizados</dt>
          <dd>{counts.realized}</dd>
        </div>
        <div>
          <dt>Pendentes</dt>
          <dd>{counts.pending}</dd>
        </div>
        <div>
          <dt>Cancelados</dt>
          <dd>{counts.cancelled}</dd>
        </div>
      </dl>
    </div>
  )
}

function AlertGroup({
  events,
  isPatientsLoading,
  patientNames,
  title,
}: {
  events: DashboardEvent[]
  isPatientsLoading: boolean
  patientNames: Map<string, string>
  title: string
}) {
  return (
    <section className="dashboard-alert-group">
      <h3>
        {title} <span>{events.length}</span>
      </h3>
      {events.length > 0 ? (
        <ul>
          {events.map((event) => (
            <li key={`${event.kind}-${event.id}`}>
              <DashboardEventLink
                event={event}
                patientName={
                  patientNames.get(event.patientId) ??
                  (isPatientsLoading
                    ? 'Carregando paciente…'
                    : 'Paciente arquivado')
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="dashboard-alert-group__empty">
          Nenhum registro neste alerta.
        </p>
      )}
    </section>
  )
}

function DashboardSkeleton() {
  return (
    <div aria-label="Carregando dashboard" className="data-skeleton-list">
      <div className="data-skeleton" />
      <div className="data-skeleton" />
      <div className="data-skeleton" />
    </div>
  )
}

export function HomePage() {
  const month = getLocalMonth()
  const dashboardQuery = useDashboard()
  const patientsQuery = usePatients()
  const patientNames = useMemo(
    () =>
      new Map(
        (patientsQuery.data ?? []).map((patient) => [patient.id, patient.nome]),
      ),
    [patientsQuery.data],
  )
  const dashboard = dashboardQuery.data
  const summary = getDashboardSummary(dashboard?.monthEvents ?? [])
  const reminderSections = [
    {
      title: 'Lembretes',
      description:
        'Os lembretes do app serão organizados aqui em uma próxima etapa.',
    },
    {
      title: 'Lembretes para enviar no WhatsApp',
      description:
        'Esta área ficará disponível quando o fluxo manual de WhatsApp for implementado.',
    },
  ]

  return (
    <section className="dashboard-page">
      <header className="page-heading data-page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Um lugar tranquilo para acompanhar a saúde de quem você ama.</p>
        </div>
        <nav aria-label="Atalhos do dashboard" className="dashboard-actions">
          <Link className="ui-button ui-button--primary" to="/consultas?novo=1">
            <CalendarPlus aria-hidden="true" size={18} />
            Nova consulta
          </Link>
          <Link className="ui-button ui-button--secondary" to="/exames?novo=1">
            <FilePlus2 aria-hidden="true" size={18} />
            Novo exame
          </Link>
          <Link
            className="ui-button ui-button--outline"
            to={`/pdf?mes=${encodeURIComponent(month)}`}
          >
            <FileText aria-hidden="true" size={18} />
            Gerar PDF do mês
          </Link>
        </nav>
      </header>

      {dashboardQuery.isLoading && <DashboardSkeleton />}

      {dashboardQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar o dashboard.</p>
          <Button
            onClick={() => void dashboardQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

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

      {dashboardQuery.isSuccess && dashboard && (
        <>
          <div className="dashboard-main-grid">
            <Card className="dashboard-panel dashboard-upcoming">
              <header className="dashboard-panel__header">
                <div>
                  <h2>Próximos 7 dias</h2>
                  <p>Consultas e exames a partir de agora.</p>
                </div>
                <span className="dashboard-panel__count">
                  {dashboard.upcomingEvents.length}
                </span>
              </header>
              {dashboard.upcomingEvents.length > 0 ? (
                <ul className="dashboard-event-list">
                  {dashboard.upcomingEvents.map((event) => (
                    <li key={`${event.kind}-${event.id}`}>
                      <DashboardEventLink
                        event={event}
                        patientName={
                          patientNames.get(event.patientId) ??
                          (patientsQuery.isLoading
                            ? 'Carregando paciente…'
                            : 'Paciente arquivado')
                        }
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  description="Quando houver compromissos próximos, eles aparecerão nesta lista."
                  icon={Stethoscope}
                  title="Nenhum compromisso nos próximos 7 dias"
                />
              )}
            </Card>

            <Card className="dashboard-panel dashboard-month">
              <header className="dashboard-panel__header">
                <div>
                  <h2>Resumo do mês</h2>
                  <p>{formatLocalMonth(month)}</p>
                </div>
              </header>
              <div className="dashboard-summary">
                <SummaryCounts counts={summary.consultas} kind="consulta" />
                <SummaryCounts counts={summary.exames} kind="exame" />
              </div>
            </Card>
          </div>

          <Card className="dashboard-panel dashboard-alerts">
            <header className="dashboard-panel__header">
              <div>
                <h2>Alertas úteis</h2>
                <p>Registros que podem precisar de acompanhamento.</p>
              </div>
            </header>
            {dashboard.consultationsWithoutRecommendations.length +
              dashboard.examsAwaitingResult.length +
              dashboard.examsWithoutReport.length >
            0 ? (
              <div className="dashboard-alert-grid">
                <AlertGroup
                  events={dashboard.examsAwaitingResult}
                  isPatientsLoading={patientsQuery.isLoading}
                  patientNames={patientNames}
                  title="Exames aguardando resultado"
                />
                <AlertGroup
                  events={dashboard.consultationsWithoutRecommendations}
                  isPatientsLoading={patientsQuery.isLoading}
                  patientNames={patientNames}
                  title="Consultas realizadas sem recomendações"
                />
                <AlertGroup
                  events={dashboard.examsWithoutReport}
                  isPatientsLoading={patientsQuery.isLoading}
                  patientNames={patientNames}
                  title="Exames realizados sem laudo registrado"
                />
              </div>
            ) : (
              <div className="dashboard-all-clear">
                <CheckCircle2 aria-hidden="true" size={20} />
                <p>Nenhum alerta identificado nos registros disponíveis.</p>
              </div>
            )}
            <p className="dashboard-data-note">
              O schema não identifica quais anexos são resultados; por isso, o
              alerta de exames realizados considera o campo de laudo registrado.
            </p>
          </Card>

          <div className="dashboard-reminders">
            {reminderSections.map((item) => (
              <Card className="dashboard-placeholder" key={item.title}>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
              </Card>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
