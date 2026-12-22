import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Archive, ArchiveRestore, Pencil, UserRoundPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from '@/features/auth/AuthContext'
import { formatDateOnly } from '@/lib/dates'
import { setPatientActive, type Patient } from './api'
import { PatientAccessManagement } from './PatientAccessManagement'
import { PatientFormDialog } from './PatientFormDialog'
import { usePatients } from './usePatients'

type PatientFilter = 'active' | 'archived' | 'all'

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toLocaleUpperCase('pt-BR') || 'P'
  )
}

function PatientSkeleton() {
  return (
    <LoadingStatus className="data-skeleton-list" label="Carregando pacientes">
      {[0, 1, 2].map((item) => (
        <div className="data-skeleton" key={item} />
      ))}
    </LoadingStatus>
  )
}

export function PacientesPage() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const patientsQuery = usePatients()
  const [filter, setFilter] = useState<PatientFilter>('active')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Patient>()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [changingStatus, setChangingStatus] = useState<Patient>()

  const changeStatusMutation = useMutation({
    mutationFn: (patient: Patient) => {
      if (!session?.user.id) throw new Error('Sessão indisponível.')
      return setPatientActive(session.user.id, patient.id, !patient.ativo)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patients'] })
      toast.success(
        changingStatus?.ativo
          ? 'Paciente arquivado. Os registros foram preservados.'
          : 'Paciente reativado.',
      )
      setChangingStatus(undefined)
    },
    onError: () => {
      toast.error('Não foi possível atualizar o estado do paciente.')
    },
  })

  const filteredPatients = useMemo(() => {
    const patients = patientsQuery.data ?? []
    const searchTerm = search.trim().toLocaleLowerCase('pt-BR')

    return patients.filter((patient) => {
      const matchesStatus =
        filter === 'all' ||
        (filter === 'active' ? patient.ativo : !patient.ativo)
      const matchesSearch =
        !searchTerm ||
        patient.nome.toLocaleLowerCase('pt-BR').includes(searchTerm)

      return matchesStatus && matchesSearch
    })
  }, [filter, patientsQuery.data, search])

  function openCreateForm() {
    setEditing(undefined)
    setIsFormOpen(true)
  }

  function openEditForm(patient: Patient) {
    setEditing(patient)
    setIsFormOpen(true)
  }

  const statusLabel = changingStatus?.ativo
    ? 'Arquivar paciente?'
    : 'Reativar paciente?'

  return (
    <section className="patient-page">
      <header className="page-heading data-page-heading">
        <div>
          <span className="patient-page__eyebrow">Rede de cuidado</span>
          <h1>Pacientes</h1>
          <p>Cadastre e mantenha os dados de quem você acompanha.</p>
        </div>
        <Button onClick={openCreateForm}>
          <UserRoundPlus aria-hidden="true" size={18} />
          Novo paciente
        </Button>
      </header>

      <div className="data-toolbar">
        <TextField
          aria-label="Buscar paciente"
          label="Buscar"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Nome do paciente"
          type="search"
          value={search}
        />
        <div
          aria-label="Filtrar pacientes"
          className="filter-tabs"
          role="group"
        >
          {(
            [
              ['active', 'Ativos'],
              ['archived', 'Arquivados'],
              ['all', 'Todos'],
            ] as const
          ).map(([value, label]) => (
            <Button
              aria-pressed={filter === value}
              key={value}
              onClick={() => setFilter(value)}
              size="small"
              variant={filter === value ? 'secondary' : 'ghost'}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {patientsQuery.isLoading && <PatientSkeleton />}

      {patientsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os pacientes.</p>
          <Button
            onClick={() => void patientsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {patientsQuery.isSuccess && filteredPatients.length === 0 && (
        <EmptyState
          description={
            search
              ? 'Tente outro nome ou ajuste o filtro.'
              : filter === 'archived'
                ? 'Pacientes arquivados aparecerão aqui.'
                : 'Adicione o primeiro paciente para começar a organizar os cuidados.'
          }
          icon={UserRoundPlus}
          title={
            search ? 'Nenhum resultado encontrado' : 'Nenhum paciente por aqui'
          }
          action={
            !search && filter !== 'archived' ? (
              <Button onClick={openCreateForm}>Cadastrar paciente</Button>
            ) : undefined
          }
        />
      )}

      {patientsQuery.isSuccess && filteredPatients.length > 0 && (
        <>
          <p className="patient-page__count" role="status">
            {filteredPatients.length}{' '}
            {filteredPatients.length === 1
              ? 'paciente encontrado'
              : 'pacientes encontrados'}
          </p>
          <div aria-label="Lista de pacientes" className="patient-list">
            {filteredPatients.map((patient) => (
              <Card className="patient-card" key={patient.id}>
                <div aria-hidden="true" className="patient-avatar">
                  {initials(patient.nome)}
                </div>
                <div className="patient-card__main">
                  <div className="patient-card__name-row">
                    <h2>{patient.nome}</h2>
                    <Badge variant={patient.ativo ? 'success' : 'neutral'}>
                      {patient.ativo ? 'Ativo' : 'Arquivado'}
                    </Badge>
                  </div>
                  <p className="patient-card__meta">
                    <span
                      aria-label="Cor de identificação"
                      className="patient-color-swatch"
                      style={{
                        backgroundColor: /^#[\da-f]{6}$/i.test(patient.cor)
                          ? patient.cor
                          : 'var(--primary)',
                      }}
                    />
                    {patient.data_nascimento
                      ? `Nascimento: ${formatDateOnly(patient.data_nascimento)}`
                      : 'Data de nascimento não informada'}
                    {patient.convenio && ` · ${patient.convenio}`}
                  </p>
                  {patient.telefone && (
                    <p className="patient-card__meta">
                      Telefone: +{patient.telefone}
                    </p>
                  )}
                </div>
                <div className="patient-card__actions">
                  <Button
                    aria-label={`Editar ${patient.nome}`}
                    onClick={() => openEditForm(patient)}
                    size="small"
                    variant="outline"
                  >
                    <Pencil aria-hidden="true" size={16} />
                    Editar
                  </Button>
                  <Button
                    aria-label={
                      patient.ativo
                        ? `Arquivar ${patient.nome}`
                        : `Reativar ${patient.nome}`
                    }
                    onClick={() => setChangingStatus(patient)}
                    size="small"
                    variant="ghost"
                  >
                    {patient.ativo ? (
                      <Archive aria-hidden="true" size={16} />
                    ) : (
                      <ArchiveRestore aria-hidden="true" size={16} />
                    )}
                    {patient.ativo ? 'Arquivar' : 'Reativar'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {patientsQuery.isSuccess && (
        <PatientAccessManagement patients={patientsQuery.data} />
      )}

      <PatientFormDialog
        onOpenChange={setIsFormOpen}
        open={isFormOpen}
        patient={editing}
      />

      <Dialog
        description="Os registros de consultas e exames serão preservados."
        footer={
          <>
            <Button
              onClick={() => setChangingStatus(undefined)}
              variant="outline"
            >
              Voltar
            </Button>
            <Button
              loading={changeStatusMutation.isPending}
              onClick={() => {
                if (changingStatus) changeStatusMutation.mutate(changingStatus)
              }}
              variant={changingStatus?.ativo ? 'destructive' : 'primary'}
            >
              {changingStatus?.ativo
                ? 'Arquivar paciente'
                : 'Reativar paciente'}
            </Button>
          </>
        }
        onOpenChange={(open) => {
          if (!open) setChangingStatus(undefined)
        }}
        open={Boolean(changingStatus)}
        title={statusLabel}
      >
        <p className="dialog-copy">
          {changingStatus?.ativo
            ? 'O paciente sairá da lista ativa, mas seus dados e compromissos não serão apagados.'
            : 'O paciente voltará a aparecer na lista ativa.'}
        </p>
      </Dialog>
    </section>
  )
}
