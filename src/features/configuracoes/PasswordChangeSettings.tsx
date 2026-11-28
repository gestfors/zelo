import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TextField } from '@/components/ui/text-field'
import { getSupabaseClient } from '@/lib/supabase'
import { z } from 'zod'
import { useAuth } from '@/features/auth/AuthContext'

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe sua senha atual.'),
    newPassword: z
      .string()
      .min(8, 'Use pelo menos 8 caracteres para a nova senha.'),
    confirmation: z.string().min(1, 'Confirme a nova senha.'),
  })
  .superRefine((values, context) => {
    if (values.newPassword !== values.confirmation) {
      context.addIssue({
        code: 'custom',
        path: ['confirmation'],
        message: 'As senhas não coincidem.',
      })
    }
    if (values.newPassword === values.currentPassword) {
      context.addIssue({
        code: 'custom',
        path: ['newPassword'],
        message: 'Escolha uma senha diferente da atual.',
      })
    }
  })

type PasswordChangeValues = z.infer<typeof passwordChangeSchema>

export function PasswordChangeSettings() {
  const { session } = useAuth()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmation: '',
    },
  })
  const updatePassword = useMutation({
    mutationFn: async (values: PasswordChangeValues) => {
      const client = getSupabaseClient()
      if (!session?.user) throw new Error('Sessão indisponível.')

      const { error } = await client.auth.updateUser({
        current_password: values.currentPassword,
        password: values.newPassword,
      })
      if (error) throw error
    },
    onSuccess: () => {
      reset()
      toast.success('Senha atualizada com segurança.')
    },
    onError: () => {
      toast.error(
        'Não foi possível atualizar a senha. Confira sua senha atual e tente novamente.',
      )
    },
  })

  return (
    <section aria-labelledby="password-change-title">
      <Card className="password-change-settings">
        <header className="settings-section__header">
          <div className="password-change-settings__heading">
            <span className="notification-settings__icon">
              <KeyRound aria-hidden="true" size={21} />
            </span>
            <div>
              <h3 id="password-change-title">Trocar senha</h3>
              <p>Atualize a senha usada para acessar sua conta do Zelo.</p>
            </div>
          </div>
        </header>

        <form
          className="password-change-form"
          onSubmit={handleSubmit((values) => updatePassword.mutate(values))}
        >
          <TextField
            autoComplete="current-password"
            error={errors.currentPassword?.message}
            label="Senha atual"
            required
            type="password"
            {...register('currentPassword')}
          />
          <TextField
            autoComplete="new-password"
            error={errors.newPassword?.message}
            hint="Use pelo menos 8 caracteres. Evite reutilizar uma senha de outro serviço."
            label="Nova senha"
            minLength={8}
            required
            type="password"
            {...register('newPassword')}
          />
          <TextField
            autoComplete="new-password"
            error={errors.confirmation?.message}
            label="Confirme a nova senha"
            required
            type="password"
            {...register('confirmation')}
          />
          <Button
            className="password-change-form__submit"
            loading={updatePassword.isPending}
            type="submit"
          >
            Atualizar senha
          </Button>
        </form>
      </Card>
    </section>
  )
}
