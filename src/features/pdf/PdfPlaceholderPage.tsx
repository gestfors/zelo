import { FileText } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { SelectField } from '@/components/ui/select-field'
import { TextField } from '@/components/ui/text-field'
import { usePatients } from '@/features/pacientes/usePatients'
import { getLocalMonth, getLocalMonthRange } from '@/lib/dates'
import { useSearchParams } from 'react-router-dom'

function getValidMonth(value: string | null) {
  if (!value) return getLocalMonth()

  try {
    getLocalMonthRange(value)
    return value
  } catch {
    return getLocalMonth()
  }
}

export function PdfPlaceholderPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const patientsQuery = usePatients()
  const month = getValidMonth(searchParams.get('mes'))
  const patientId = searchParams.get('paciente') ?? ''

  function updateParameter(key: string, value: string) {
    const nextSearchParams = new URLSearchParams(searchParams)
    if (value) nextSearchParams.set(key, value)
    else nextSearchParams.delete(key)
    setSearchParams(nextSearchParams, { replace: true })
  }

  return (
    <section className="pdf-placeholder-page">
      <header className="page-heading">
        <h1>PDF do mês</h1>
        <p>Escolha o período e o paciente para preparar o documento.</p>
      </header>

      <div className="pdf-placeholder-filters">
        <TextField
          label="Mês"
          onChange={(event) => updateParameter('mes', event.target.value)}
          type="month"
          value={month}
        />
        <SelectField
          disabled={patientsQuery.isLoading}
          label="Paciente"
          onChange={(event) => updateParameter('paciente', event.target.value)}
          options={(patientsQuery.data ?? []).map((patient) => ({
            value: patient.id,
            label: patient.nome,
          }))}
          placeholder="Todos os pacientes"
          value={patientId}
        />
      </div>

      {patientsQuery.isError && (
        <p className="form-note form-note--error" role="alert">
          Não foi possível carregar os pacientes para o filtro.
        </p>
      )}

      <EmptyState
        description="A geração local do PDF será disponibilizada em uma próxima etapa."
        icon={FileText}
        title="Parâmetros do PDF selecionados"
      />
    </section>
  )
}
