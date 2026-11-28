import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { MailPlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TextField } from '@/components/ui/text-field'
import { useAuth } from '@/features/auth/AuthContext'
import { getSupabaseClient } from '@/lib/supabase'

const inviteSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(254),
})

type InviteValues = z.infer<typeof inviteSchema>

export function InviteUserSettings() {
  const { session } = useAuth()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '' },
  })
  const sendInvite = useMutation({
    mutationFn: async (values: InviteValues) => {
      const { error } = await getSupabaseClient().functions.invoke(
        'convidar-usuario',
        { body: { email: values.email.trim() } },
      )
      if (error) throw error
    },
    onSuccess: () => {
      reset()
      toast.success(
        'Convite enviado. A pessoa receberá um e-mail para criar a senha.',
      )
    },
    onError: () => {
      toast.error(
        'Não foi possível enviar o convite. Confira o e-mail e tente novamente.',
      )
    },
  })

  if (session?.user.app_metadata.zelo_role !== 'admin') return null

  return (
    <section aria-labelledby="invite-user-title">
      <Card className="invite-user-settings">
        <header className="settings-section__header">
          <div className="password-change-settings__heading">
            <span className="notification-settings__icon">
              <MailPlus aria-hidden="true" size={21} />
            </span>
            <div>
              <h3 id="invite-user-title">Convidar alguém para usar o Zelo</h3>
              <p>
                Envie um convite para a pessoa criar a própria conta e definir
                uma senha.
              </p>
            </div>
          </div>
        </header>

        <form
          className="invite-user-form"
          onSubmit={handleSubmit((values) => sendInvite.mutate(values))}
        >
          <TextField
            autoComplete="email"
            error={errors.email?.message}
            label="E-mail de quem você quer convidar"
            maxLength={254}
            placeholder="familia@exemplo.com"
            required
            type="email"
            {...register('email')}
          />
          <Button loading={sendInvite.isPending} type="submit">
            <MailPlus aria-hidden="true" size={17} />
            Enviar convite
          </Button>
        </form>

        <div className="invite-user-settings__notice">
          <p>
            Cada convite cria uma conta separada. Os pacientes, consultas,
            exames e anexos da sua conta não serão compartilhados com a pessoa
            convidada.
          </p>
          <p>
            O convite é enviado pelo e-mail de autenticação configurado no
            Supabase. O SMTP dos lembretes não configura automaticamente esse
            envio.
          </p>
        </div>
      </Card>
    </section>
  )
}
