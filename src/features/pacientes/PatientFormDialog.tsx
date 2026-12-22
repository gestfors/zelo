import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/text-field'
import { TextareaField } from '@/components/ui/textarea-field'
import { useAuth } from '@/features/auth/AuthContext'
import { invitePatientAccount, savePatient, type Patient } from './api'
import { patientCreationSchema, type PatientCreationFormValues } from './schema'

interface PatientFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  patient?: Patient
}

function getDefaultValues(patient?: Patient): PatientCreationFormValues {
  return {
    nome: patient?.nome ?? '',
    data_nascimento: patient?.data_nascimento ?? '',
    telefone: patient?.telefone ?? '',
    convenio: patient?.convenio ?? '',
    observacoes: patient?.observacoes ?? '',
    cor: patient?.cor ?? '#b14333',
    convidarPaciente: false,
    emailPaciente: '',
  }
}

export function PatientFormDialog({
  onOpenChange,
  open,
  patient,
}: PatientFormDialogProps) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const inviteOptionId = useId()
  const [failedInvitationPatientId, setFailedInvitationPatientId] =
    useState<string>()
  const isAdmin = session?.user.app_metadata.zelo_role === 'admin'
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<PatientCreationFormValues>({
    resolver: zodResolver(patientCreationSchema),
    defaultValues: getDefaultValues(patient),
  })
  const shouldInvitePatient = useWatch({
    control,
    name: 'convidarPaciente',
  })
  const invitationFailed =
    shouldInvitePatient && failedInvitationPatientId !== undefined

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setFailedInvitationPatientId(undefined)
    onOpenChange(nextOpen)
  }

  const saveMutation = useMutation({
    mutationFn: async (values: PatientCreationFormValues) => {
      if (!session?.user.id) throw new Error('Sessão indisponível.')
      const savedPatient = await savePatient(
        session.user.id,
        values,
        patient?.id ?? failedInvitationPatientId,
      )

      if (!isAdmin || !values.convidarPaciente) {
        return { patient: savedPatient, invitation: 'not-requested' as const }
      }

      const email = values.emailPaciente?.trim()
      if (!email) throw new Error('Informe um e-mail válido para o convite.')

      try {
        const invitation = await invitePatientAccount(savedPatient.id, email)
        return { patient: savedPatient, invitation }
      } catch {
        return { patient: savedPatient, invitation: 'failed' as const }
      }
    },
    onSuccess: async ({ patient: savedPatient, invitation }) => {
      await queryClient.invalidateQueries({ queryKey: ['patients'] })
      await queryClient.invalidateQueries({ queryKey: ['patient-access'] })

      if (invitation === 'failed') {
        setFailedInvitationPatientId(savedPatient.id)
        toast.error(
          'Paciente salvo, mas não foi possível confirmar o convite e o vínculo. Verifique se o convite chegou antes de tentar novamente.',
        )
        return
      }

      toast.success(
        invitation === 'invited'
          ? 'Paciente salvo e convite enviado.'
          : invitation === 'resent'
            ? 'Paciente salvo e convite reenviado.'
            : invitation === 'reinvited'
              ? 'Paciente salvo e link de acesso enviado para a conta existente.'
              : invitation === 'already-linked'
                ? 'Este paciente já tem acesso vinculado.'
                : patient
                  ? 'Paciente atualizado.'
                  : 'Paciente cadastrado.',
      )
      handleOpenChange(false)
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
      description="Você mantém o controle dos dados e pode escolher se o paciente terá acesso individual."
      onOpenChange={handleOpenChange}
      open={open}
      title={patient ? 'Editar paciente' : 'Novo paciente'}
      footer={
        <>
          <Button
            disabled={saveMutation.isPending}
            onClick={() => handleOpenChange(false)}
            variant="outline"
          >
            Voltar
          </Button>
          <Button
            form="patient-form"
            loading={saveMutation.isPending}
            type="submit"
          >
            {invitationFailed
              ? 'Salvar e tentar convite novamente'
              : 'Salvar paciente'}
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
        {isAdmin && (
          <div className="patient-access-fields">
            <label className="patient-access-toggle" htmlFor={inviteOptionId}>
              <input
                id={inviteOptionId}
                type="checkbox"
                {...register('convidarPaciente')}
              />
              <span>Convidar o paciente para acessar o próprio perfil</span>
            </label>
            {shouldInvitePatient && (
              <>
                <TextField
                  autoComplete="email"
                  error={errors.emailPaciente?.message}
                  label="E-mail do paciente"
                  maxLength={254}
                  placeholder="paciente@exemplo.com"
                  required
                  type="email"
                  {...register('emailPaciente')}
                />
                <p className="patient-access-note">
                  O convite permite consultar o próprio perfil e consultas e
                  exames, sem anexos. Alterações serão enviadas a você para
                  aprovação. O paciente define a própria senha ao aceitar o
                  convite.
                </p>
              </>
            )}
            {invitationFailed && (
              <p className="patient-access-error" role="alert">
                O cadastro foi salvo, mas o convite não foi confirmado. Confira
                o e-mail antes de tentar novamente para evitar duplicidade.
              </p>
            )}
          </div>
        )}
      </form>
    </Dialog>
  )
}
