import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/text-field'
import { TextareaField } from '@/components/ui/textarea-field'
import { useAuth } from '@/features/auth/AuthContext'
import { savePatient, type Patient } from './api'
import { patientSchema, type PatientFormValues } from './schema'

interface PatientFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  patient?: Patient
}

function getDefaultValues(patient?: Patient): PatientFormValues {
  return {
    nome: patient?.nome ?? '',
    data_nascimento: patient?.data_nascimento ?? '',
    telefone: patient?.telefone ?? '',
    convenio: patient?.convenio ?? '',
    observacoes: patient?.observacoes ?? '',
    cor: patient?.cor ?? '#b14333',
  }
}

export function PatientFormDialog({
  onOpenChange,
  open,
  patient,
}: PatientFormDialogProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: getDefaultValues(patient),
  })
  const saveMutation = useMutation({
    mutationFn: (values: PatientFormValues) => {
      if (!session?.user.id) throw new Error('Sessão indisponível.')
      return savePatient(session.user.id, values, patient?.id)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patients'] })
      toast.success(patient ? 'Paciente atualizado.' : 'Paciente cadastrado.')
      onOpenChange(false)
    },
    onError: () => {
      toast.error('Não foi possível salvar. Revise os dados e tente novamente.')
    },
  })

  useEffect(() => {
    if (open) reset(getDefaultValues(patient))
  }, [open, patient, reset])

  return (
    <Dialog
      description="As informações ficam disponíveis somente na sua conta."
      onOpenChange={onOpenChange}
      open={open}
      title={patient ? 'Editar paciente' : 'Novo paciente'}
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
            form="patient-form"
            loading={saveMutation.isPending}
            type="submit"
          >
            Salvar paciente
          </Button>
        </>
      }
    >
      <form
        className="form-grid"
        id="patient-form"
        onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
      >
        <TextField
          autoComplete="name"
          error={errors.nome?.message}
          label="Nome"
          maxLength={100}
          required
          {...register('nome')}
        />
        <TextField
          error={errors.data_nascimento?.message}
          label="Data de nascimento"
          type="date"
          {...register('data_nascimento')}
        />
        <TextField
          autoComplete="tel"
          error={errors.telefone?.message}
          hint="Opcional. Informe DDD e número; o código 55 será incluído ao salvar."
          label="Telefone"
          placeholder="(11) 99999-1234"
          type="tel"
          {...register('telefone')}
        />
        <TextField
          autoComplete="organization"
          error={errors.convenio?.message}
          label="Convênio"
          maxLength={120}
          {...register('convenio')}
        />
        <div className="ui-field patient-color-field">
          <label className="ui-field__label" htmlFor="patient-color">
            Cor de identificação
          </label>
          <input
            aria-invalid={errors.cor ? true : undefined}
            className="patient-color-input"
            id="patient-color"
            type="color"
            {...register('cor')}
          />
          {errors.cor?.message && (
            <p className="ui-field__error" role="alert">
              {errors.cor.message}
            </p>
          )}
        </div>
        <TextareaField
          className="patient-notes"
          error={errors.observacoes?.message}
          label="Observações"
          maxLength={2000}
          rows={3}
          {...register('observacoes')}
        />
      </form>
    </Dialog>
  )
}
