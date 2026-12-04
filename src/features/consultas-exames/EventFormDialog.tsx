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
import { useAuth } from '@/features/auth/AuthContext'
import { toDateTimeLocal } from '@/lib/dates'
import type { Patient } from '@/features/pacientes/api'
import { saveConsultation, saveExam, type Consultation, type Exam } from './api'
import {
  consultationSchema,
  examSchema,
  type ConsultationFormValues,
  type ExamFormValues,
} from './schema'
import { useEventSuggestions } from './hooks'

type ConsultationDialogProps = {
  kind: 'consulta'
  open: boolean
  onOpenChange: (open: boolean) => void
  patients: Patient[]
  event?: Consultation
}

type ExamDialogProps = {
  kind: 'exame'
  open: boolean
  onOpenChange: (open: boolean) => void
  patients: Patient[]
  event?: Exam
}

type EventFormDialogProps = ConsultationDialogProps | ExamDialogProps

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
const consultationStatusOptions = Constants.public.Enums.status_consulta.map(
  (value) => ({
    value,
    label: consultationStatusLabels[value],
  }),
)
const examStatusOptions = Constants.public.Enums.status_exame.map((value) => ({
  value,
  label: examStatusLabels[value],
}))

function getPatientOptions(patients: Patient[], currentPatientId?: string) {
  return patients
    .filter((patient) => patient.ativo || patient.id === currentPatientId)
    .map((patient) => ({ value: patient.id, label: patient.nome }))
}

function getDateTimeDefault(value?: string) {
  return value ?? toDateTimeLocal(new Date().toISOString())
}

export function EventFormDialog(props: EventFormDialogProps) {
  if (props.kind === 'consulta') {
    return <ConsultationFormDialog {...props} />
  }

  return <ExamFormDialog {...props} />
}

function ConsultationFormDialog({
  event,
  onOpenChange,
  open,
  patients,
}: ConsultationDialogProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const suggestions = useEventSuggestions(open)
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ConsultationFormValues>({
    resolver: zodResolver(consultationSchema),
    defaultValues: getConsultationDefaults(event),
  })
  const saveMutation = useMutation({
    mutationFn: (values: ConsultationFormValues) => {
      if (!session?.user.id) throw new Error('Sessão indisponível.')
      return saveConsultation(session.user.id, values, event)
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events', 'consulta'] }),
        queryClient.invalidateQueries({ queryKey: ['event', 'consulta'] }),
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['reminder-history'] }),
      ])
      if (result.remindersInvalidated) {
        toast.success(event ? 'Consulta atualizada.' : 'Consulta cadastrada.')
      } else {
        toast.error(
          'A consulta foi salva, mas os lembretes não puderam ser atualizados.',
        )
      }
      onOpenChange(false)
    },
    onError: () => {
      toast.error('Não foi possível salvar a consulta. Tente novamente.')
    },
  })

  useEffect(() => {
    if (open) reset(getConsultationDefaults(event))
  }, [event, open, reset])

  const patientOptions = getPatientOptions(patients, event?.paciente_id)

  return (
    <Dialog
      description="Os dados são salvos somente na sua conta."
      footer={
        <>
          <Button
            disabled={saveMutation.isPending}
            onClick={() => onOpenChange(false)}
            variant="outline"
          >
            Voltar
          </Button>
          <Button
            form="consultation-form"
            loading={saveMutation.isPending}
            type="submit"
          >
            Salvar consulta
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={event ? 'Editar consulta' : 'Nova consulta'}
    >
      <form
        className="form-grid form-grid--two"
        id="consultation-form"
        onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
      >
        <SelectField
          error={errors.paciente_id?.message}
          label="Paciente"
          options={patientOptions}
          placeholder="Selecione um paciente"
          required
          {...register('paciente_id')}
        />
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
          list="consultation-doctors"
          required
          {...register('medico')}
        />
        <datalist id="consultation-doctors">
          {suggestions.data?.medicos.map((doctor) => (
            <option key={doctor} value={doctor} />
          ))}
        </datalist>
        <TextField
          error={errors.especialidade?.message}
          label="Especialidade"
          list="consultation-specialties"
          {...register('especialidade')}
        />
        <datalist id="consultation-specialties">
          {suggestions.data?.especialidades.map((specialty) => (
            <option key={specialty} value={specialty} />
          ))}
        </datalist>
        <TextField
          error={errors.local?.message}
          label="Local"
          list="consultation-locations"
          {...register('local')}
        />
        <datalist id="consultation-locations">
          {suggestions.data?.locais.map((location) => (
            <option key={location} value={location} />
          ))}
        </datalist>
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
        {suggestions.isError && (
          <p className="form-note form-note--error" role="status">
            Sugestões de registros anteriores estão indisponíveis; você pode
            preencher os campos normalmente.
          </p>
        )}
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

function ExamFormDialog({
  event,
  onOpenChange,
  open,
  patients,
}: ExamDialogProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const suggestions = useEventSuggestions(open)
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),
    defaultValues: getExamDefaults(event),
  })
  const saveMutation = useMutation({
    mutationFn: (values: ExamFormValues) => {
      if (!session?.user.id) throw new Error('Sessão indisponível.')
      return saveExam(session.user.id, values, event)
    },
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events', 'exame'] }),
        queryClient.invalidateQueries({ queryKey: ['event', 'exame'] }),
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['reminder-history'] }),
      ])
      if (result.remindersInvalidated) {
        toast.success(event ? 'Exame atualizado.' : 'Exame cadastrado.')
      } else {
        toast.error(
          'O exame foi salvo, mas os lembretes não puderam ser atualizados.',
        )
      }
      onOpenChange(false)
    },
    onError: () => {
      toast.error('Não foi possível salvar o exame. Tente novamente.')
    },
  })

  useEffect(() => {
    if (open) reset(getExamDefaults(event))
  }, [event, open, reset])

  const patientOptions = getPatientOptions(patients, event?.paciente_id)

  return (
    <Dialog
      description="Os dados são salvos somente na sua conta."
      footer={
        <>
          <Button
            disabled={saveMutation.isPending}
            onClick={() => onOpenChange(false)}
            variant="outline"
          >
            Voltar
          </Button>
          <Button
            form="exam-form"
            loading={saveMutation.isPending}
            type="submit"
          >
            Salvar exame
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title={event ? 'Editar exame' : 'Novo exame'}
    >
      <form
        className="form-grid form-grid--two"
        id="exam-form"
        onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
      >
        <SelectField
          error={errors.paciente_id?.message}
          label="Paciente"
          options={patientOptions}
          placeholder="Selecione um paciente"
          required
          {...register('paciente_id')}
        />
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
          list="exam-doctors"
          {...register('medico_solicitante')}
        />
        <datalist id="exam-doctors">
          {suggestions.data?.medicos.map((doctor) => (
            <option key={doctor} value={doctor} />
          ))}
        </datalist>
        <TextField
          error={errors.local?.message}
          label="Local"
          list="exam-locations"
          {...register('local')}
        />
        <datalist id="exam-locations">
          {suggestions.data?.locais.map((location) => (
            <option key={location} value={location} />
          ))}
        </datalist>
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
        {suggestions.isError && (
          <p className="form-note form-note--error" role="status">
            Sugestões de registros anteriores estão indisponíveis; você pode
            preencher os campos normalmente.
          </p>
        )}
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

function getConsultationDefaults(event?: Consultation): ConsultationFormValues {
  return {
    paciente_id: event?.paciente_id ?? '',
    medico: event?.medico ?? '',
    especialidade: event?.especialidade ?? '',
    local: event?.local ?? '',
    data_hora: event ? toDateTimeLocal(event.data_hora) : getDateTimeDefault(),
    status: event?.status ?? 'agendado',
    recomendacoes: event?.recomendacoes ?? '',
    medicamentos: event?.medicamentos ?? '',
    proxima_consulta_sugerida: event?.proxima_consulta_sugerida ?? '',
    lembrete_app: event?.lembrete_app ?? 'nenhum',
  }
}

function getExamDefaults(event?: Exam): ExamFormValues {
  return {
    paciente_id: event?.paciente_id ?? '',
    nome_exame: event?.nome_exame ?? '',
    medico_solicitante: event?.medico_solicitante ?? '',
    local: event?.local ?? '',
    data_hora: event ? toDateTimeLocal(event.data_hora) : getDateTimeDefault(),
    status: event?.status ?? 'agendado',
    preparo: event?.preparo ?? '',
    laudo: event?.laudo ?? '',
    lembrete_app: event?.lembrete_app ?? 'nenhum',
  }
}
