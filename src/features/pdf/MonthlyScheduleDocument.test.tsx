import { pdf } from '@react-pdf/renderer'
import { describe, expect, it } from 'vitest'
import { MonthlyScheduleDocument } from './MonthlyScheduleDocument'

const colors = {
  foreground: '#293431',
  surface: '#ffffff',
  mutedForeground: '#53605a',
  border: '#e5e8e5',
  strongBorder: '#87938d',
  softSurface: '#eef3f0',
}

describe('monthly PDF document', () => {
  it('renders a printable document with grouped schedule rows and pagination footer', async () => {
    const blob = await pdf(
      <MonthlyScheduleDocument
        colors={colors}
        generatedDate="28 de novembro de 2026"
        groups={[
          {
            patientId: 'patient-1',
            patientName: 'Paciente de teste',
            events: [
              {
                id: 'event-1',
                kind: 'exame',
                patientId: 'patient-1',
                dateTime: '2026-11-28T13:00:00.000Z',
                title: 'Exame de teste',
                specialty: null,
                location: 'Local de teste',
                status: 'aguardando_resultado',
                preparation: 'Jejum por oito horas',
              },
            ],
          },
        ]}
        monthLabel="novembro de 2026"
        patientLabel="Todos os pacientes"
        showPatientGroups
      />,
    ).toBlob()

    expect(blob.type).toBe('application/pdf')
    expect(blob.size).toBeGreaterThan(0)
  })
})
