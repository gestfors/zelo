import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from './AuthContext'
import { getSupabaseClient } from '@/lib/supabase'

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
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<SetupValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: { password: '', confirmation: '' },
  })
  const setPassword = useMutation({
    mutationFn: async (values: SetupValues) => {
      const { error } = await getSupabaseClient().auth.updateUser({
        password: values.password,
        data: { zelo_invite_pending: false },
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Conta configurada. Boas-vindas ao Zelo!')
      navigate('/', { replace: true })
    },
    onError: () => {
      toast.error('Não foi possível definir a senha. Tente novamente.')
    },
  })

  const isPendingInvite =
    session?.user.user_metadata.zelo_invite_pending === true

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
              Defina uma senha para concluir a criação da sua conta.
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
