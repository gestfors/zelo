import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from './AuthContext'
import { getSupabaseClient } from '@/lib/supabase'
import { activatePatientAccess } from '@/features/pacientes/access-api'
import { useOwnPatientAccessLink } from '@/features/pacientes/access-hooks'

const setupSchema = z
  .object({
    password: z.string().min(8, 'Use pelo menos 8 caracteres.'),
    confirmation: z.string().min(1, 'Confirme sua senha.'),
  })
  .refine((values) => values.password === values.confirmation, {
    path: ['confirmation'],
    message: 'As senhas não coincidem.',
  })

type SetupValues = z.infer<typeof setupSchema>

export function InviteAcceptancePage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const linkQuery = useOwnPatientAccessLink()
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<SetupValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: { password: '', confirmation: '' },
  })

  async function finishAcceptance() {
    // A ativação do vínculo vale no banco (RLS): até aqui, o convite pendente
    // não concedia leitura de nenhum dado do paciente.
    const activatedPatientAccess = await activatePatientAccess()
    await queryClient.invalidateQueries({ queryKey: ['patient-access'] })
    toast.success('Conta configurada. Boas-vindas ao Zelo!')
    navigate(activatedPatientAccess ? '/paciente' : '/', { replace: true })
  }

  const setPassword = useMutation({
    mutationFn: async (values: SetupValues) => {
      const { error } = await getSupabaseClient().auth.updateUser({
        password: values.password,
        data: { zelo_invite_pending: false },
      })
      if (error) throw error
      await finishAcceptance()
    },
    onError: () => {
      toast.error(
        'Não foi possível concluir o convite. Se a senha já foi definida, use o botão de concluir a ativação.',
      )
      void linkQuery.refetch()
    },
  })

  const activateOnly = useMutation({
    mutationFn: finishAcceptance,
    onError: () => {
      toast.error('Não foi possível ativar o acesso. Tente novamente.')
    },
  })

  const isPendingInvite =
    session?.user.user_metadata.zelo_invite_pending === true
  // Senha já definida, mas a ativação do vínculo não concluiu (ex.: falha de
  // rede logo após definir a senha): permite concluir sem novo convite.
  const needsActivationOnly =
    !isPendingInvite && linkQuery.data?.state === 'aguardando-aceite'

  return (
    <main className="auth-page">
      <section aria-labelledby="invite-acceptance-title" className="auth-panel">
        <Link aria-label="Zelo, início" className="auth-brand" to="/">
          Zelo
        </Link>
        {isPendingInvite ? (
          <>
            <h1 id="invite-acceptance-title">Boas-vindas ao Zelo</h1>
            <p className="auth-intro">
              Defina uma senha para concluir a criação da sua conta. Se você foi
              convidado como paciente, o acesso ao seu perfil só é ativado
              depois desta etapa.
            </p>
            <form
              className="auth-form"
              onSubmit={handleSubmit((values) => setPassword.mutate(values))}
            >
              <TextField
                autoComplete="new-password"
                error={errors.password?.message}
                hint="Use pelo menos 8 caracteres."
                label="Crie uma senha"
                minLength={8}
                required
                type="password"
                {...register('password')}
              />
              <TextField
                autoComplete="new-password"
                error={errors.confirmation?.message}
                label="Confirme a senha"
                required
                type="password"
                {...register('confirmation')}
              />
              <Button loading={setPassword.isPending} type="submit">
                Criar conta
              </Button>
            </form>
          </>
        ) : needsActivationOnly ? (
          <>
            <h1 id="invite-acceptance-title">Quase lá</h1>
            <p className="auth-intro">
              Sua senha já está definida. Falta só ativar o acesso ao seu perfil
              de paciente.
            </p>
            <Button
              loading={activateOnly.isPending}
              onClick={() => activateOnly.mutate()}
              type="button"
            >
              Concluir ativação do acesso
            </Button>
          </>
        ) : (
          <>
            <h1 id="invite-acceptance-title">Convite indisponível</h1>
            <p className="auth-intro">
              Este convite já foi concluído ou não está mais ativo. Entre na sua
              conta ou peça um novo convite.
            </p>
            <Link className="ui-button ui-button--primary" to="/login">
              Ir para entrar
            </Link>
          </>
        )}
      </section>
    </main>
  )
}
