import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import {
  formatDateWithWeekdayShort,
  formatLocalTime,
  toDateTimeLocal,
} from '@/lib/dates'
import {
  getEventKindLabel,
  getStatusInfo,
} from '@/features/consultas-exames/event-presentation'
import { summarizePreparation, type PdfPatientGroup } from './model'

interface MonthlyScheduleDocumentProps {
  monthLabel: string
  patientLabel: string
  generatedDate: string
  groups: PdfPatientGroup[]
  showPatientGroups: boolean
}

const columns = [
  { key: 'date', label: 'Data', width: '13%' },
  { key: 'time', label: 'Horário', width: '7%' },
  { key: 'kind', label: 'Tipo', width: '8%' },
  { key: 'title', label: 'Médico / exame', width: '18%' },
  { key: 'specialty', label: 'Especialidade', width: '12%' },
  { key: 'location', label: 'Local', width: '13%' },
  { key: 'status', label: 'Status', width: '12%' },
  { key: 'preparation', label: 'Preparo (resumo)', width: '17%' },
] as const

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingHorizontal: 32,
    paddingBottom: 52,
    fontFamily: 'Helvetica',
    fontSize: 8,
    color: '#293431',
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 18,
    fontWeight: 700,
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 10,
    color: '#53605a',
    marginBottom: 18,
  },
  patientHeading: {
    marginTop: 12,
    marginBottom: 5,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#cbd2cd',
    fontSize: 10,
    fontWeight: 700,
  },
  table: {
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#eef3f0',
    borderBottomWidth: 1,
    borderBottomColor: '#aeb8b1',
  },
  headerCell: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    fontSize: 7,
    fontWeight: 700,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderBottomWidth: 0.6,
    borderBottomColor: '#d9dedb',
  },
  cell: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    lineHeight: 1.35,
  },
  eventType: {
    fontWeight: 700,
  },
  footer: {
    position: 'absolute',
    left: 32,
    right: 32,
    bottom: 20,
    paddingTop: 6,
    borderTopWidth: 0.7,
    borderTopColor: '#cbd2cd',
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#53605a',
    fontSize: 7,
  },
})

function TableHeader() {
  return (
    <View style={styles.headerRow} wrap={false}>
      {columns.map((column) => (
        <Text
          key={column.key}
          style={[styles.headerCell, { width: column.width }]}
        >
          {column.label}
        </Text>
      ))}
    </View>
  )
}

function EventRow({ event }: { event: PdfPatientGroup['events'][number] }) {
  const status = getStatusInfo(event.kind, event.status)
  const values: Record<(typeof columns)[number]['key'], string> = {
    date: formatDateWithWeekdayShort(
      toDateTimeLocal(event.dateTime).slice(0, 10),
    ),
    time: formatLocalTime(event.dateTime),
    kind: getEventKindLabel(event.kind),
    title: event.title,
    specialty: event.specialty || '—',
    location: event.location || '—',
    status: status.label,
    preparation:
      event.kind === 'exame'
        ? summarizePreparation(event.preparation) || '—'
        : '—',
  }

  return (
    <View style={styles.row} wrap={false}>
      {columns.map((column) => (
        <Text
          key={column.key}
          style={[
            styles.cell,
            { width: column.width },
            column.key === 'kind' ? styles.eventType : undefined,
          ]}
        >
          {values[column.key]}
        </Text>
      ))}
    </View>
  )
}

export function MonthlyScheduleDocument({
  generatedDate,
  groups,
  monthLabel,
  patientLabel,
  showPatientGroups,
}: MonthlyScheduleDocumentProps) {
  return (
    <Document
      author="Zelo"
      subject={`Agenda de saúde — ${monthLabel}`}
      title="Zelo — Agenda de saúde"
    >
      <Page orientation="landscape" size="A4" style={styles.page} wrap>
        <Text style={styles.title}>Zelo — Agenda de saúde</Text>
        <Text style={styles.subtitle}>
          {monthLabel} · {patientLabel}
        </Text>
        {groups.map((group) => (
          <View key={group.patientId} style={styles.table}>
            {showPatientGroups && (
              <Text style={styles.patientHeading}>
                Paciente: {group.patientName}
              </Text>
            )}
            <TableHeader />
            {group.events.map((event) => (
              <EventRow event={event} key={`${event.kind}-${event.id}`} />
            ))}
          </View>
        ))}
        <View fixed style={styles.footer}>
          <Text>Gerado em {generatedDate}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Página ${pageNumber} de ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}
