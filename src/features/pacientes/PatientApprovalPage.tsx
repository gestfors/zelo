import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { formatDateOnly, formatDateTime } from '@/lib/dates'
import { usePatients } from './usePatients'
import { reviewPatientRequest, type PatientAccessRequest } from './access-api'
import { useMasterPatientRequests } from './access-hooks'
import type { Json } from '@/types/database.types'

const requestEntityLabels: Record<PatientAccessRequest['entidade'], string> = {
  perfil: 'Perfil',
  consulta: 'Consulta',
  exame: 'Exame',
}

const requestOperationLabels: Record<PatientAccessRequest['operacao'], string> =
  {
    adicionar: 'Inclusão',
    editar: 'Alteração',
    cancelar: 'Cancelamento',
  }

const fieldLabels: Record<string, string> = {
  nome: 'Nome',
  data_nascimento: 'Data de nascimento',
  telefone: 'Telefone',
  convenio: 'Convênio',
  observacoes: 'Observações',
  medico: 'Médico',
  especialidade: 'Especialidade',
  local: 'Local',
  data_hora: 'Data e hora',
  status: 'Status',
  recomendacoes: 'Recomendações',
  medicamentos: 'Medicamentos',
  proxima_consulta_sugerida: 'Próxima consulta sugerida',
  nome_exame: 'Exame',
  medico_solicitante: 'Médico solicitante',
  preparo: 'Preparo',
  laudo: 'Laudo e observações',
  lembrete_app: 'Lembrete no app',
}

const eventStatusLabels: Record<string, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  em_preparo: 'Em preparo',
  realizado: 'Realizado',
  aguardando_resultado: 'Aguardando resultado',
  resultado_disponivel: 'Resultado disponível',
  cancelado: 'Cancelado',
}

const reminderLabels: Record<string, string> = {
  nenhum: 'Sem lembrete',
  '7d': '7 dias antes',
  '24h': '24 horas antes',
  ambos: '7 dias e 24 horas antes',
}

function formatProposedValue(key: string, value: Json | undefined) {
  if (value === undefined || value === null || value === '') {
    return 'Não informado'
  }
  if (key === 'data_hora' && typeof value === 'string') {
    const timestamp = Date.parse(value)
    return Number.isFinite(timestamp) ? formatDateTime(value) : value
  }
  if (key === 'data_nascimento' && typeof value === 'string') {
    return formatDateOnly(value)
  }
  if (key === 'status' && typeof value === 'string') {
    return eventStatusLabels[value] ?? value
  }
  if (key === 'lembrete_app' && typeof value === 'string') {
    return reminderLabels[value] ?? value
  }
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value) ?? ''
}

function getProposalEntries(data: Json) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return []
  }

  return Object.entries(data).map(([key, value]) => ({
    label: fieldLabels[key] ?? key,
    value: formatProposedValue(key, value),
  }))
}

export function PatientApprovalPage() {
  const queryClient = useQueryClient()
  const patientsQuery = usePatients()
  const patients = useMemo(() => patientsQuery.data ?? [], [patientsQuery.data])
  const patientIds = useMemo(
    () => patients.map((patient) => patient.id),
    [patients],
  )
  const requestsQuery = useMasterPatientRequests(patientIds)
  const patientNames = useMemo(
    () => new Map(patients.map((patient) => [patient.id, patient.nome])),
    [patients],
  )

  const reviewMutation = useMutation({
    mutationFn: ({
      requestId,
      decision,
    }: {
      requestId: string
      decision: 'aprovar' | 'rejeitar'
    }) => reviewPatientRequest(requestId, decision),
    onSuccess: async (_result, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['patient-requests'] }),
        queryClient.invalidateQueries({ queryKey: ['patients'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['reminder-history'] }),
      ])
      toast.success(
        variables.decision === 'aprovar'
          ? 'Solicitação aprovada e dados oficiais atualizados.'
          : 'Solicitação recusada. Os dados oficiais foram mantidos.',
      )
    },
    onError: () => {
      toast.error(
        'Não foi possível revisar. Atualize a lista e confira se o pedido ainda está pendente.',
      )
    },
  })

  return (
    <section className="patient-approval-page">
      <header className="page-heading data-page-heading">
        <div>
          <span className="patient-page__eyebrow">Rede de cuidado</span>
          <h1>Solicitações de pacientes</h1>
          <p>
            Revise cada proposta. Só a aprovação altera o perfil ou a agenda
            oficial.
          </p>
        </div>
      </header>

      {patientsQuery.isLoading && (
        <LoadingStatus
          className="data-skeleton-list"
          label="Carregando pacientes"
        >
          <div className="data-skeleton" />
        </LoadingStatus>
      )}

      {patientsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os pacientes da sua conta.</p>
          <Button
            onClick={() => void patientsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {patientsQuery.isSuccess && patients.length === 0 && (
        <EmptyState
          description="As solicitações dos pacientes vinculados aparecerão aqui."
          title="Nenhum paciente cadastrado"
        />
      )}

      {patientsQuery.isSuccess &&
        patients.length > 0 &&
        requestsQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton-list"
            label="Carregando solicitações"
          >
            {[0, 1].map((item) => (
              <div className="data-skeleton" key={item} />
            ))}
          </LoadingStatus>
        )}

      {requestsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar as solicitações pendentes.</p>
          <Button
            onClick={() => void requestsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {requestsQuery.isSuccess && requestsQuery.data.length === 0 && (
        <EmptyState
          description="Quando um paciente vinculado enviar uma proposta, ela será listada aqui."
          title="Nenhuma solicitação pendente"
        />
      )}

      {requestsQuery.isSuccess && requestsQuery.data.length > 0 && (
        <div className="patient-approval-list">
          {requestsQuery.data.map(({ request, currentEvent }) => (
            <Card className="patient-approval-card" key={request.id}>
              <header className="patient-approval-card__header">
                <div>
                  <p className="patient-approval-card__patient">
                    {patientNames.get(request.paciente_id) ?? 'Paciente'}
                  </p>
                  <h2>
                    {requestOperationLabels[request.operacao]} de{' '}
                    {requestEntityLabels[request.entidade].toLocaleLowerCase(
                      'pt-BR',
                    )}
                  </h2>
                  <p>Enviada em {formatDateTime(request.created_at)}</p>
                  {currentEvent && (
                    <p className="patient-approval-card__current">
                      Atual: {currentEvent.title} ·{' '}
                      {formatDateTime(currentEvent.dateTime)}
                    </p>
                  )}
                </div>
                <Badge variant="warning">Pendente</Badge>
              </header>

              {request.operacao === 'cancelar' ? (
                <>
                  <p className="patient-approval-card__cancel">
                    {currentEvent
                      ? `O paciente pediu o cancelamento de ${currentEvent.title}. A agenda só será alterada após sua aprovação.`
                      : 'O compromisso não está mais disponível. Atualize os dados antes de revisar este pedido.'}
                  </p>
                  {currentEvent && request.evento_id && (
                    <Link
                      className="patient-approval-card__current-link"
                      to={`/${request.entidade === 'consulta' ? 'consultas' : 'exames'}/${request.evento_id}`}
                    >
                      Abrir compromisso atual
                    </Link>
                  )}
                </>
              ) : (
                <dl className="patient-approval-card__proposal">
                  {getProposalEntries(request.dados_propostos).map((field) => (
                    <div key={field.label}>
                      <dt>{field.label}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="patient-approval-card__actions">
                <Button
                  disabled={reviewMutation.isPending}
                  loading={
                    reviewMutation.isPending &&
                    reviewMutation.variables?.requestId === request.id &&
                    reviewMutation.variables.decision === 'rejeitar'
                  }
                  onClick={() =>
                    reviewMutation.mutate({
                      requestId: request.id,
                      decision: 'rejeitar',
                    })
                  }
                  variant="outline"
                >
                  Recusar
                </Button>
                <Button
                  disabled={reviewMutation.isPending}
                  loading={
                    reviewMutation.isPending &&
                    reviewMutation.variables?.requestId === request.id &&
                    reviewMutation.variables.decision === 'aprovar'
                  }
                  onClick={() =>
                    reviewMutation.mutate({
                      requestId: request.id,
                      decision: 'aprovar',
                    })
                  }
                >
                  Aprovar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
