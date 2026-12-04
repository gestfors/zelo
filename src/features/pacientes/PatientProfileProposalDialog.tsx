import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/text-field'
import { TextareaField } from '@/components/ui/textarea-field'
import { normalizeBrazilianPhone } from '@/lib/phone'
import { patientSchema } from './schema'
import { submitPatientRequest, type PatientProfile } from './access-api'

const profileProposalSchema = patientSchema.omit({ cor: true })
type ProfileProposalValues = z.infer<typeof profileProposalSchema>

interface PatientProfileProposalDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  patient: PatientProfile
}

function getDefaultValues(patient: PatientProfile): ProfileProposalValues {
  return {
    nome: patient.nome,
    data_nascimento: patient.data_nascimento ?? '',
    telefone: patient.telefone ?? '',
    convenio: patient.convenio ?? '',
    observacoes: patient.observacoes ?? '',
  }
}

export function PatientProfileProposalDialog({
  onOpenChange,
  open,
  patient,
}: PatientProfileProposalDialogProps) {
  const queryClient = useQueryClient()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ProfileProposalValues>({
    resolver: zodResolver(profileProposalSchema),
    defaultValues: getDefaultValues(patient),
  })

  const requestMutation = useMutation({
    mutationFn: (values: ProfileProposalValues) =>
      submitPatientRequest({
        patientId: patient.id,
        entity: 'perfil',
        operation: 'editar',
        eventId: null,
        proposedData: {
          nome: values.nome.trim(),
          data_nascimento: values.data_nascimento?.trim() || null,
          telefone: normalizeBrazilianPhone(values.telefone),
          convenio: values.convenio?.trim() || null,
          observacoes: values.observacoes?.trim() || null,
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['patient-requests'] })
      toast.success('Solicitação enviada para aprovação.')
      onOpenChange(false)
    },
    onError: () => {
      toast.error(
        'Não foi possível enviar. Talvez já exista uma solicitação pendente para seu perfil.',
      )
    },
  })

  useEffect(() => {
    if (open) reset(getDefaultValues(patient))
  }, [open, patient, reset])

  return (
    <Dialog
      description="As mudanças só serão aplicadas depois que o responsável pela conta aprová-las."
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
            form="patient-profile-proposal-form"
            loading={requestMutation.isPending}
            type="submit"
          >
            Enviar solicitação
          </Button>
        </>
      }
      onOpenChange={onOpenChange}
      open={open}
      title="Propor alteração do perfil"
    >
      <form
        className="form-grid"
        id="patient-profile-proposal-form"
        onSubmit={handleSubmit((values) => requestMutation.mutate(values))}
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
          hint="Informe DDD e número; o código 55 será incluído ao enviar."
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
        <TextareaField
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
