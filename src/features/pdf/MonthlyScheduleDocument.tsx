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
import type { PdfPalette } from './pdf-theme'

interface MonthlyScheduleDocumentProps {
  monthLabel: string
  patientLabel: string
  generatedDate: string
  groups: PdfPatientGroup[]
  showPatientGroups: boolean
  colors: PdfPalette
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

function createStyles(colors: PdfPalette) {
  return StyleSheet.create({
    page: {
      paddingTop: 32,
      paddingHorizontal: 32,
      paddingBottom: 52,
      fontFamily: 'Helvetica',
      fontSize: 8,
      color: colors.foreground,
      backgroundColor: colors.surface,
    },
    title: {
      fontSize: 18,
      fontWeight: 700,
      marginBottom: 5,
    },
    subtitle: {
      fontSize: 10,
      color: colors.mutedForeground,
      marginBottom: 18,
    },
    patientHeading: {
      marginTop: 12,
      marginBottom: 5,
      paddingBottom: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.strongBorder,
      fontSize: 10,
      fontWeight: 700,
    },
    table: {
      width: '100%',
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: colors.softSurface,
      borderBottomWidth: 1,
      borderBottomColor: colors.strongBorder,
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
      borderBottomColor: colors.border,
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
      borderTopColor: colors.strongBorder,
      flexDirection: 'row',
      justifyContent: 'space-between',
      color: colors.mutedForeground,
      fontSize: 7,
    },
  })
}

type DocumentStyles = ReturnType<typeof createStyles>

function TableHeader({ styles }: { styles: DocumentStyles }) {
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

function EventRow({
  event,
  styles,
}: {
  event: PdfPatientGroup['events'][number]
  styles: DocumentStyles
}) {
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
  colors,
  generatedDate,
  groups,
  monthLabel,
  patientLabel,
  showPatientGroups,
}: MonthlyScheduleDocumentProps) {
  const styles = createStyles(colors)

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
            <TableHeader styles={styles} />
            {group.events.map((event) => (
              <EventRow
                event={event}
                key={`${event.kind}-${event.id}`}
                styles={styles}
              />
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
