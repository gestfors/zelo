import { zodResolver } from '@hookform/resolvers/zod'
import { Constants } from '@/types/database.types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { SelectField } from '@/components/ui/select-field'
import { TextField } from '@/components/ui/text-field'
import { TextareaField } from '@/components/ui/textarea-field'
import { localDateTimeToIso, toDateTimeLocal } from '@/lib/dates'
import {
  submitPatientRequest,
  type PatientConsultation,
  type PatientExam,
} from './access-api'
import {
  consultationSchema,
  examSchema,
  type ConsultationFormValues,
  type ExamFormValues,
} from '@/features/consultas-exames/schema'

type PatientEventProposalDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientId: string
} & (
  | { kind: 'consulta'; event?: PatientConsultation }
  | { kind: 'exame'; event?: PatientExam }
)

const reminderLabels = {
  nenhum: 'Sem lembrete',
  '7d': '7 dias antes',
  '24h': '24 horas antes',
  ambos: '7 dias e 24 horas antes',
} as const

const consultationStatusLabels = {
  agendado: 'Agendada',
  confirmado: 'Confirmada',
  realizado: 'Realizada',
  cancelado: 'Cancelada',
} as const

const examStatusLabels = {
  agendado: 'Agendado',
  em_preparo: 'Em preparo',
  realizado: 'Realizado',
  aguardando_resultado: 'Aguardando resultado',
  resultado_disponivel: 'Resultado disponível',
  cancelado: 'Cancelado',
} as const

const reminderOptions = Constants.public.Enums.lembrete_app_pref.map(
  (value) => ({ value, label: reminderLabels[value] }),
)
const consultationStatusOptions = Constants.public.Enums.status_consulta
  .filter((value) => value !== 'cancelado')
  .map((value) => ({ value, label: consultationStatusLabels[value] }))
const examStatusOptions = Constants.public.Enums.status_exame
  .filter((value) => value !== 'cancelado')
  .map((value) => ({ value, label: examStatusLabels[value] }))

export function PatientEventProposalDialog(
  props: PatientEventProposalDialogProps,
) {
  if (props.kind === 'consulta') {
    return <ConsultationProposalForm {...props} />
  }
  return <ExamProposalForm {...props} />
}

function ConsultationProposalForm({
  event,
  kind,
  onOpenChange,
  open,
  patientId,
}: Extract<PatientEventProposalDialogProps, { kind: 'consulta' }>) {
  const queryClient = useQueryClient()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ConsultationFormValues>({
    resolver: zodResolver(consultationSchema),
    defaultValues: getConsultationDefaults(patientId, event),
  })
  const requestMutation = useMutation({
    mutationFn: (values: ConsultationFormValues) =>
      submitPatientRequest({
        patientId,
        entity: kind,
        operation: event ? 'editar' : 'adicionar',
        eventId: event?.id ?? null,
        proposedData: {
          medico: values.medico.trim(),
          especialidade: values.especialidade?.trim() || null,
          local: values.local?.trim() || null,
          data_hora: localDateTimeToIso(values.data_hora),
          status: values.status,
          recomendacoes: values.recomendacoes?.trim() || null,
          medicamentos: values.medicamentos?.trim() || null,
          proxima_consulta_sugerida:
            values.proxima_consulta_sugerida?.trim() || null,
          lembrete_app: values.lembrete_app,
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-requests'] })
      toast.success('Solicitação enviada para aprovação.')
      onOpenChange(false)
    },
    onError: () => {
      toast.error(
        'Não foi possível enviar. Verifique se já existe uma solicitação pendente para este compromisso.',
      )
    },
  })

  useEffect(() => {
    if (open) reset(getConsultationDefaults(patientId, event))
  }, [event, open, patientId, reset])

  return (
    <Dialog
      description="O responsável pela conta revisará a proposta antes de alterar a agenda oficial."
      footer={
        <>
          <Button
            disabled={requestMutation.isPending}
            onClick={() => onOpenChange(false)}
            variant="outline"
          >
            Voltar
          </Button>
          <Button
            form="patient-consultation-proposal-form"
            loading={requestMutation.isPending}
            type="submit"
          >
            Enviar solicitação
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={event ? 'Propor alteração de consulta' : 'Solicitar consulta'}
    >
      <form
        className="form-grid form-grid--two"
        id="patient-consultation-proposal-form"
        onSubmit={handleSubmit((values) => requestMutation.mutate(values))}
      >
        <TextField
          error={errors.data_hora?.message}
          label="Data e hora"
          required
          type="datetime-local"
          {...register('data_hora')}
        />
        <TextField
          error={errors.medico?.message}
          label="Médico"
          required
          {...register('medico')}
        />
        <TextField
          error={errors.especialidade?.message}
          label="Especialidade"
          {...register('especialidade')}
        />
        <TextField
          error={errors.local?.message}
          label="Local"
          {...register('local')}
        />
        <SelectField
          error={errors.status?.message}
          label="Status"
          options={consultationStatusOptions}
          {...register('status')}
        />
        <SelectField
          error={errors.lembrete_app?.message}
          label="Lembrete no app"
          options={reminderOptions}
          {...register('lembrete_app')}
        />
        <TextareaField
          error={errors.recomendacoes?.message}
          label="Recomendações"
          rows={3}
          {...register('recomendacoes')}
        />
        <TextareaField
          error={errors.medicamentos?.message}
          label="Medicamentos"
          rows={3}
          {...register('medicamentos')}
        />
        <TextareaField
          error={errors.proxima_consulta_sugerida?.message}
          label="Próxima consulta sugerida"
          rows={2}
          {...register('proxima_consulta_sugerida')}
        />
      </form>
    </Dialog>
  )
}

function ExamProposalForm({
  event,
  kind,
  onOpenChange,
  open,
  patientId,
}: Extract<PatientEventProposalDialogProps, { kind: 'exame' }>) {
  const queryClient = useQueryClient()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),
    defaultValues: getExamDefaults(patientId, event),
  })
  const requestMutation = useMutation({
    mutationFn: (values: ExamFormValues) =>
      submitPatientRequest({
        patientId,
        entity: kind,
        operation: event ? 'editar' : 'adicionar',
        eventId: event?.id ?? null,
        proposedData: {
          nome_exame: values.nome_exame.trim(),
          medico_solicitante: values.medico_solicitante?.trim() || null,
          local: values.local?.trim() || null,
          data_hora: localDateTimeToIso(values.data_hora),
          status: values.status,
          preparo: values.preparo?.trim() || null,
          laudo: values.laudo?.trim() || null,
          lembrete_app: values.lembrete_app,
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-requests'] })
      toast.success('Solicitação enviada para aprovação.')
      onOpenChange(false)
    },
    onError: () => {
      toast.error(
        'Não foi possível enviar. Verifique se já existe uma solicitação pendente para este compromisso.',
      )
    },
  })

  useEffect(() => {
    if (open) reset(getExamDefaults(patientId, event))
  }, [event, open, patientId, reset])

  return (
    <Dialog
      description="O responsável pela conta revisará a proposta antes de alterar a agenda oficial."
      footer={
        <>
          <Button
            disabled={requestMutation.isPending}
            onClick={() => onOpenChange(false)}
            variant="outline"
          >
            Voltar
          </Button>
          <Button
            form="patient-exam-proposal-form"
            loading={requestMutation.isPending}
            type="submit"
          >
            Enviar solicitação
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={event ? 'Propor alteração de exame' : 'Solicitar exame'}
    >
      <form
        className="form-grid form-grid--two"
        id="patient-exam-proposal-form"
        onSubmit={handleSubmit((values) => requestMutation.mutate(values))}
      >
        <TextField
          error={errors.data_hora?.message}
          label="Data e hora"
          required
          type="datetime-local"
          {...register('data_hora')}
        />
        <TextField
          error={errors.nome_exame?.message}
          label="Nome do exame"
          required
          {...register('nome_exame')}
        />
        <TextField
          error={errors.medico_solicitante?.message}
          label="Médico solicitante"
          {...register('medico_solicitante')}
        />
        <TextField
          error={errors.local?.message}
          label="Local"
          {...register('local')}
        />
        <SelectField
          error={errors.status?.message}
          label="Status"
          options={examStatusOptions}
          {...register('status')}
        />
        <SelectField
          error={errors.lembrete_app?.message}
          label="Lembrete no app"
          options={reminderOptions}
          {...register('lembrete_app')}
        />
        <TextareaField
          error={errors.preparo?.message}
          label="Preparo"
          rows={3}
          {...register('preparo')}
        />
        <TextareaField
          error={errors.laudo?.message}
          label="Laudo e observações"
          rows={3}
          {...register('laudo')}
        />
      </form>
    </Dialog>
  )
}

function getConsultationDefaults(
  patientId: string,
  event?: PatientConsultation,
): ConsultationFormValues {
  return {
    paciente_id: patientId,
    medico: event?.medico ?? '',
    especialidade: event?.especialidade ?? '',
    local: event?.local ?? '',
    data_hora: event
      ? toDateTimeLocal(event.data_hora)
      : toDateTimeLocal(new Date().toISOString()),
    status: event?.status ?? 'agendado',
    recomendacoes: event?.recomendacoes ?? '',
    medicamentos: event?.medicamentos ?? '',
    proxima_consulta_sugerida: event?.proxima_consulta_sugerida ?? '',
    lembrete_app: event?.lembrete_app ?? 'nenhum',
  }
}

function getExamDefaults(
  patientId: string,
  event?: PatientExam,
): ExamFormValues {
  return {
    paciente_id: patientId,
    nome_exame: event?.nome_exame ?? '',
    medico_solicitante: event?.medico_solicitante ?? '',
    local: event?.local ?? '',
    data_hora: event
      ? toDateTimeLocal(event.data_hora)
      : toDateTimeLocal(new Date().toISOString()),
    status: event?.status ?? 'agendado',
    preparo: event?.preparo ?? '',
    laudo: event?.laudo ?? '',
    lembrete_app: event?.lembrete_app ?? 'nenhum',
  }
}
