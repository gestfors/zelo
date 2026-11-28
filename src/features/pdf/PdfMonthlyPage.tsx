import { FileDown, MessageCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { SelectField } from '@/components/ui/select-field'
import {
  formatDateOnly,
  formatDateWithWeekdayShort,
  formatLocalMonth,
  formatLocalTime,
  getLocalDate,
  getLocalMonth,
  getLocalMonthRange,
  toDateTimeLocal,
} from '@/lib/dates'
import {
  getEventHref,
  getEventKindLabel,
  getStatusInfo,
} from '@/features/consultas-exames/event-presentation'
import { getPdfPalette } from './pdf-theme'
import { usePdfPatients, usePdfSchedule } from './hooks'
import {
  buildWhatsAppMessage,
  groupPdfEventsByPatient,
  sortPdfEvents,
  summarizePreparation,
  type PdfPatientGroup,
  type PdfScheduleEvent,
} from './model'

const monthOptions = [
  ['01', 'Janeiro'],
  ['02', 'Fevereiro'],
  ['03', 'Março'],
  ['04', 'Abril'],
  ['05', 'Maio'],
  ['06', 'Junho'],
  ['07', 'Julho'],
  ['08', 'Agosto'],
  ['09', 'Setembro'],
  ['10', 'Outubro'],
  ['11', 'Novembro'],
  ['12', 'Dezembro'],
]

type PreviewField = [label: string, value: string]

function getValidMonth(value: string | null) {
  if (!value) return getLocalMonth()

  try {
    getLocalMonthRange(value)
    return value
  } catch {
    return getLocalMonth()
  }
}

function updateMonthParams(
  searchParams: URLSearchParams,
  setSearchParams: (
    params: URLSearchParams,
    options: { replace: boolean },
  ) => void,
  year: string,
  month: string,
) {
  const nextSearchParams = new URLSearchParams(searchParams)
  nextSearchParams.set('mes', `${year}-${month}`)
  nextSearchParams.delete('ano')
  setSearchParams(nextSearchParams, { replace: true })
}

function getPreviewFields(event: PdfScheduleEvent) {
  const status = getStatusInfo(event.kind, event.status)
  const localDateTime = toDateTimeLocal(event.dateTime)
  const preparation =
    event.kind === 'exame' ? summarizePreparation(event.preparation) : ''
  const fields: PreviewField[] = [
    ['Data', formatDateWithWeekdayShort(localDateTime.slice(0, 10))],
    ['Horário', formatLocalTime(event.dateTime)],
    ['Tipo', getEventKindLabel(event.kind)],
    ['Médico / exame', event.title],
    ['Especialidade', event.specialty || '—'],
    ['Local', event.location || '—'],
    ['Status', status.label],
    ...(event.kind === 'exame' && preparation
      ? [['Preparo (resumo)', preparation] as PreviewField]
      : []),
  ]

  return fields
}

function PreviewEventDesktopRow({ event }: { event: PdfScheduleEvent }) {
  const status = getStatusInfo(event.kind, event.status)
  const [date, time, kind, title, specialty, location, , preparation] =
    getPreviewFields(event)

  return (
    <tr className="pdf-preview-table__row">
      <td>{date[1]}</td>
      <td>{time[1]}</td>
      <td>{kind[1]}</td>
      <td>
        <Link to={getEventHref(event.kind, event.id)}>{title[1]}</Link>
      </td>
      <td>{specialty[1]}</td>
      <td>{location[1]}</td>
      <td>
        <Badge variant={status.variant}>{status.label}</Badge>
      </td>
      <td>{preparation?.[1] ?? '—'}</td>
    </tr>
  )
}

function PreviewEventMobileRow({ event }: { event: PdfScheduleEvent }) {
  const [date, time, , title, , , status, ...optionalFields] =
    getPreviewFields(event)
  const fields = [date, time, status, ...optionalFields]

  return (
    <li className="pdf-preview-mobile-row">
      <Link
        className="pdf-preview-mobile-row__title"
        to={getEventHref(event.kind, event.id)}
      >
        {title[1]}
      </Link>
      <dl>
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

function PreviewGroup({
  group,
  showPatientName,
}: {
  group: PdfPatientGroup
  showPatientName: boolean
}) {
  return (
    <section className="pdf-preview-group">
      {showPatientName && (
        <h3>
          <span>Paciente: {group.patientName}</span>
          <span className="pdf-preview-group__count">
            {group.events.length}{' '}
            {group.events.length === 1 ? 'registro' : 'registros'}
          </span>
        </h3>
      )}
      <div className="pdf-preview-table-wrap">
        <table className="pdf-preview-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Horário</th>
              <th>Tipo</th>
              <th>Médico / exame</th>
              <th>Especialidade</th>
              <th>Local</th>
              <th>Status</th>
              <th>Preparo (resumo)</th>
            </tr>
          </thead>
          <tbody>
            {group.events.map((event) => (
              <PreviewEventDesktopRow
                event={event}
                key={`${event.kind}-${event.id}`}
              />
            ))}
          </tbody>
        </table>
      </div>
      <ul className="pdf-preview-mobile-list">
        {group.events.map((event) => (
          <PreviewEventMobileRow
            event={event}
            key={`${event.kind}-${event.id}-mobile`}
          />
        ))}
      </ul>
    </section>
  )
}

function LoadingSchedule() {
  return (
    <LoadingStatus className="data-skeleton-list" label="Carregando prévia">
      <div className="data-skeleton" />
      <div className="data-skeleton" />
    </LoadingStatus>
  )
}

export function PdfMonthlyPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const patientsQuery = usePdfPatients()
  const month = getValidMonth(searchParams.get('mes'))
  const [yearText, monthText] = month.split('-')
  const monthNumber = monthText
  const patientId = searchParams.get('paciente') ?? ''
  const patient = patientsQuery.data?.find((item) => item.id === patientId)
  const selectedPatientId = patient ? patientId : ''
  const scheduleQuery = usePdfSchedule(month, selectedPatientId)
  const events = useMemo(
    () => sortPdfEvents(scheduleQuery.data ?? []),
    [scheduleQuery.data],
  )
  const patientGroups = useMemo(
    () => groupPdfEventsByPatient(events, patientsQuery.data ?? []),
    [events, patientsQuery.data],
  )
  const selectedGroups = useMemo<PdfPatientGroup[]>(() => {
    if (!selectedPatientId) return patientGroups
    const selectedGroup = patientGroups.find(
      (group) => group.patientId === selectedPatientId,
    )
    return selectedGroup ? [selectedGroup] : []
  }, [patientGroups, selectedPatientId])
  const monthLabel = formatLocalMonth(month)
  const patientLabel = patient?.name ?? 'Todos os pacientes'
  const yearOptions = useMemo(() => {
    const currentYear = Number(getLocalMonth().slice(0, 4))
    const selectedYear = Number(yearText)
    const firstYear = Math.min(currentYear - 20, selectedYear)
    const lastYear = Math.max(currentYear + 5, selectedYear)
    return Array.from({ length: lastYear - firstYear + 1 }, (_, index) =>
      String(firstYear + index),
    )
  }, [yearText])
  const isLoading = patientsQuery.isLoading || scheduleQuery.isLoading
  const hasError = patientsQuery.isError || scheduleQuery.isError
  const hasEvents = events.length > 0
  const consultationCount = events.filter(
    (event) => event.kind === 'consulta',
  ).length
  const examCount = events.length - consultationCount
  const whatsAppHref = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage(monthLabel))}`
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationError, setGenerationError] = useState('')

  function setSelectedPatient(value: string) {
    const nextSearchParams = new URLSearchParams(searchParams)
    if (value) nextSearchParams.set('paciente', value)
    else nextSearchParams.delete('paciente')
    setSearchParams(nextSearchParams, { replace: true })
  }

  function handleMonthChange(value: string) {
    updateMonthParams(searchParams, setSearchParams, yearText, value)
  }

  function handleYearChange(value: string) {
    updateMonthParams(searchParams, setSearchParams, value, monthNumber)
  }

  async function handleDownloadPdf() {
    if (!hasEvents || isGenerating) return

    setIsGenerating(true)
    setGenerationError('')
    try {
      const [{ pdf }, { MonthlyScheduleDocument }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./MonthlyScheduleDocument'),
      ])
      const blob = await pdf(
        <MonthlyScheduleDocument
          colors={getPdfPalette()}
          generatedDate={formatDateOnly(getLocalDate())}
          groups={selectedGroups}
          monthLabel={monthLabel}
          patientLabel={patientLabel}
          showPatientGroups={!selectedPatientId}
        />,
      ).toBlob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `zelo-agenda-${month}.pdf`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch {
      setGenerationError('Não foi possível gerar o PDF. Tente novamente.')
    } finally {
      setIsGenerating(false)
    }
  }

  async function retryQueries() {
    await Promise.all([patientsQuery.refetch(), scheduleQuery.refetch()])
  }

  return (
    <section className="pdf-monthly-page">
      <header className="page-heading pdf-monthly-heading">
        <div>
          <span className="pdf-monthly-heading__eyebrow">
            Agenda para levar
          </span>
          <h1>PDF mensal</h1>
          <p>Prepare uma agenda mensal para consultar ou compartilhar.</p>
        </div>
      </header>

      <Card className="pdf-monthly-controls">
        <header className="pdf-monthly-controls__header">
          <h2>Escolha o período e o paciente</h2>
          <p>A prévia e o arquivo vão seguir estes filtros.</p>
        </header>
        <SelectField
          label="Mês"
          onChange={(event) => handleMonthChange(event.target.value)}
          options={monthOptions.map(([value, label]) => ({
            value,
            label,
          }))}
          value={monthNumber}
        />
        <SelectField
          label="Ano"
          onChange={(event) => handleYearChange(event.target.value)}
          options={yearOptions.map((value) => ({
            value,
            label: value,
          }))}
          value={yearText}
        />
        <SelectField
          disabled={patientsQuery.isLoading || patientsQuery.isError}
          label="Paciente"
          onChange={(event) => setSelectedPatient(event.target.value)}
          options={(patientsQuery.data ?? []).map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          placeholder="Todos os pacientes"
          value={selectedPatientId}
        />
      </Card>

      {hasError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os dados para a prévia.</p>
          <Button onClick={() => void retryQueries()} variant="outline">
            Tentar novamente
          </Button>
        </div>
      )}

      {patientsQuery.isSuccess && patientsQuery.data.length === 0 && (
        <EmptyState
          description="Cadastre um paciente antes de preparar uma agenda mensal."
          title="Nenhum paciente cadastrado"
        />
      )}

      {isLoading && <LoadingSchedule />}

      {!isLoading && !hasError && hasEvents && (
        <>
          <Card className="pdf-monthly-preview">
            <header className="pdf-monthly-preview__header">
              <div>
                <h2>Zelo — Agenda de saúde</h2>
                <p>
                  {monthLabel} · {patientLabel}
                </p>
              </div>
              <div
                aria-label="Resumo da agenda"
                className="pdf-monthly-preview__stats"
                role="group"
              >
                <span>
                  <strong>{events.length}</strong>
                  <small>
                    {events.length === 1 ? 'compromisso' : 'compromissos'}
                  </small>
                </span>
                <span>
                  <strong>{consultationCount}</strong>
                  <small>
                    {consultationCount === 1 ? 'consulta' : 'consultas'}
                  </small>
                </span>
                <span>
                  <strong>{examCount}</strong>
                  <small>{examCount === 1 ? 'exame' : 'exames'}</small>
                </span>
              </div>
            </header>
            {!selectedPatientId && (
              <p className="pdf-monthly-preview__group-note">
                Os eventos estão agrupados por paciente e ordenados
                cronologicamente em cada grupo.
              </p>
            )}
            <div className="pdf-monthly-preview__groups">
              {selectedGroups.map((group) => (
                <PreviewGroup
                  group={group}
                  key={group.patientId}
                  showPatientName={!selectedPatientId}
                />
              ))}
            </div>
          </Card>

          <div className="pdf-monthly-actions">
            <Button
              loading={isGenerating}
              onClick={() => void handleDownloadPdf()}
            >
              {!isGenerating && <FileDown aria-hidden="true" size={18} />}
              {isGenerating ? 'Gerando PDF' : 'Baixar PDF'}
            </Button>
            <a
              aria-disabled={isGenerating}
              className="ui-button ui-button--secondary"
              href={whatsAppHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle aria-hidden="true" size={18} />
              Compartilhar via WhatsApp
            </a>
          </div>
          <p className="pdf-monthly-whatsapp-note">
            O WhatsApp abre somente com uma mensagem textual. O PDF não será
            anexado automaticamente; baixe-o e anexe manualmente na conversa.
          </p>
          {generationError && (
            <div className="data-error" role="alert">
              <p>{generationError}</p>
              <Button
                onClick={() => void handleDownloadPdf()}
                variant="outline"
              >
                Tentar novamente
              </Button>
            </div>
          )}
        </>
      )}

      {!isLoading && !hasError && events.length === 0 && (
        <EmptyState
          description={`Não há consultas nem exames em ${monthLabel}${patient ? ` para ${patient.name}` : ''}.`}
          title="Nenhum evento neste período"
        />
      )}
    </section>
  )
}
