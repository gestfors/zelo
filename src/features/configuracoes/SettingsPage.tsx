import { zodResolver } from '@hookform/resolvers/zod'
import { Bell, BellOff, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { TextField } from '@/components/ui/text-field'
import {
  useReminderSettings,
  useSaveBrowserNotificationPreference,
  useSaveReminderSettings,
  useSentEmailReminders,
} from '@/features/lembretes/hooks'
import {
  requestBrowserNotificationPermission,
  type BrowserNotificationPermission,
} from '@/features/lembretes/notifications'
import { useNotificationPermission } from '@/features/lembretes/useNotificationPermission'
import {
  reminderSettingsSchema,
  type ReminderSettingsFormInput,
  type ReminderSettingsFormValues,
} from './schema'
import { formatDateTime } from '@/lib/dates'

const permissionLabels: Record<BrowserNotificationPermission, string> = {
  default: 'Não solicitada',
  granted: 'Permitida',
  denied: 'Bloqueada',
  unsupported: 'Indisponível neste navegador',
}

function BrowserNotificationSettings() {
  const settingsQuery = useReminderSettings()
  const savePreference = useSaveBrowserNotificationPreference()
  const { permission, refreshPermission } = useNotificationPermission()
  const [isRequesting, setIsRequesting] = useState(false)

  async function handleEnable() {
    setIsRequesting(true)
    try {
      const nextPermission = await requestBrowserNotificationPermission()
      refreshPermission()
      if (nextPermission !== 'granted') {
        if (nextPermission === 'denied') {
          toast.error(
            'A permissão foi bloqueada. Altere-a nas configurações do navegador para ativar os avisos.',
          )
        }
        return
      }

      await savePreference.mutateAsync(true)
      toast.success('Notificações ativadas neste navegador.')
    } catch {
      toast.error('Não foi possível ativar as notificações. Tente novamente.')
    } finally {
      setIsRequesting(false)
    }
  }

  async function handleDisable() {
    try {
      await savePreference.mutateAsync(false)
      toast.success('Notificações desativadas no Zelo.')
    } catch {
      toast.error('Não foi possível salvar a preferência. Tente novamente.')
    }
  }

  const enabled =
    settingsQuery.data?.notificacoes_ativas === true && permission === 'granted'
  const isBusy = isRequesting || savePreference.isPending

  return (
    <section aria-labelledby="browser-notifications-title">
      <Card className="notification-settings">
        <div className="notification-settings__heading">
          <span className="notification-settings__icon">
            <Bell aria-hidden="true" size={22} />
          </span>
          <div>
            <h3 id="browser-notifications-title">Notificações do navegador</h3>
            <p>
              Permissão atual: <strong>{permissionLabels[permission]}</strong>
            </p>
          </div>
        </div>

        <div className="notification-settings__copy">
          <p>
            Antes de pedir permissão: o Zelo exibirá somente mensagens
            genéricas, como “Você tem um compromisso de saúde em breve”. Elas
            não incluem nomes, médicos, exames, locais ou preparo.
          </p>
          <p className="notification-settings__notice">
            Os avisos dependem do navegador e são avaliados com o app aberto.
            Com o Zelo fechado, não há garantia de recebimento por este canal;
            nesta versão, somente o e-mail automático funciona em segundo plano.
          </p>
          <p className="notification-settings__privacy">
            <ShieldCheck aria-hidden="true" size={17} />A prevenção de
            duplicidade guarda neste navegador apenas identificadores
            criptográficos, sem nomes ou dados clínicos.
          </p>
        </div>

        {settingsQuery.isLoading && (
          <div
            aria-label="Carregando preferência"
            className="data-skeleton notification-settings__skeleton"
          />
        )}

        {settingsQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar a preferência de notificações.</p>
            <Button
              onClick={() => void settingsQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {settingsQuery.isSuccess && permission === 'unsupported' && (
          <p className="notification-settings__status">
            Este navegador não oferece notificações. Os lembretes dentro do app
            continuam funcionando.
          </p>
        )}

        {settingsQuery.isSuccess && permission === 'denied' && (
          <p className="notification-settings__status">
            A permissão está bloqueada. Para alterá-la, abra as configurações de
            privacidade deste site no navegador. Os lembretes dentro do app
            continuam funcionando.
          </p>
        )}

        {settingsQuery.isSuccess &&
          permission !== 'unsupported' &&
          permission !== 'denied' &&
          (enabled ? (
            <Button
              disabled={isBusy}
              loading={savePreference.isPending}
              onClick={() => void handleDisable()}
              variant="outline"
            >
              <BellOff aria-hidden="true" size={17} />
              Desativar notificações
            </Button>
          ) : (
            <Button
              disabled={isBusy}
              loading={isBusy}
              onClick={() => void handleEnable()}
            >
              <Bell aria-hidden="true" size={17} />
              {permission === 'default'
                ? 'Solicitar permissão e ativar'
                : 'Ativar neste navegador'}
            </Button>
          ))}
      </Card>
    </section>
  )
}

function EmailReminderSettings() {
  const settingsQuery = useReminderSettings()
  const saveSettings = useSaveReminderSettings()
  const {
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<ReminderSettingsFormInput, unknown, ReminderSettingsFormValues>({
    resolver: zodResolver(reminderSettingsSchema),
    defaultValues: {
      email_lembretes_ativo: false,
      email_destino: '',
      horario_lembrete: '09:00',
    },
  })

  useEffect(() => {
    const settings = settingsQuery.data
    if (!settings) return

    reset({
      email_lembretes_ativo: settings.email_lembretes_ativo,
      email_destino: settings.email_destino ?? '',
      horario_lembrete: settings.horario_lembrete.slice(0, 5),
    })
  }, [reset, settingsQuery.data])

  const onSubmit = handleSubmit((values) => {
    saveSettings.mutate(values, {
      onSuccess: () => toast.success('Preferências de e-mail salvas.'),
      onError: () =>
        toast.error(
          'Não foi possível salvar as preferências. Tente novamente.',
        ),
    })
  })

  return (
    <section aria-labelledby="email-reminders-title">
      <Card className="email-reminder-settings">
        <header className="settings-section__header">
          <div>
            <h3 id="email-reminders-title">Lembretes por e-mail</h3>
            <p>
              O envio automático é executado pelo servidor, mesmo com o app
              fechado, até cerca de uma hora após o horário mínimo configurado.
              Ele depende do Supabase estar ativo.
            </p>
          </div>
        </header>

        <p className="email-reminder-settings__note">
          As mensagens contêm somente tipo de compromisso, paciente, data e
          horário. Não incluem preparo, local ou dados clínicos.
        </p>

        {settingsQuery.isLoading && (
          <div
            aria-label="Carregando configurações de e-mail"
            className="data-skeleton-list"
          >
            <div className="data-skeleton" />
          </div>
        )}

        {settingsQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar as configurações de e-mail.</p>
            <Button
              onClick={() => void settingsQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {settingsQuery.isSuccess && (
          <form className="email-reminder-form" onSubmit={onSubmit}>
            <label className="email-reminder-toggle">
              <input type="checkbox" {...register('email_lembretes_ativo')} />
              <span>Receber lembretes por e-mail</span>
            </label>

            <div className="email-reminder-fields">
              <TextField
                autoComplete="email"
                error={errors.email_destino?.message}
                hint="Se deixar vazio, os avisos serão enviados ao e-mail usado para entrar no Zelo."
                label="E-mail de destino (opcional)"
                placeholder="familia@exemplo.com"
                type="email"
                {...register('email_destino')}
              />
              <TextField
                error={errors.horario_lembrete?.message}
                hint="O cron verifica os lembretes de hora em hora, no fuso de São Paulo."
                label="Horário mínimo de envio"
                type="time"
                {...register('horario_lembrete')}
              />
            </div>

            <Button loading={saveSettings.isPending} type="submit">
              Salvar preferências de e-mail
            </Button>
          </form>
        )}
      </Card>
    </section>
  )
}

function SentEmailHistory() {
  const sentEmailsQuery = useSentEmailReminders()

  return (
    <section
      aria-labelledby="sent-email-reminders-title"
      className="sent-email-history"
    >
      <header className="settings-section__header">
        <div>
          <h3 id="sent-email-reminders-title">E-mails enviados</h3>
          <p>Histórico somente para consulta, limitado à sua conta.</p>
        </div>
      </header>

      {sentEmailsQuery.isLoading && (
        <div
          aria-label="Carregando e-mails enviados"
          className="data-skeleton-list"
        >
          <div className="data-skeleton" />
          <div className="data-skeleton" />
        </div>
      )}

      {sentEmailsQuery.isError && (
        <div className="data-error" role="alert">
          <p>Não foi possível carregar os e-mails enviados.</p>
          <Button
            onClick={() => void sentEmailsQuery.refetch()}
            variant="outline"
          >
            Tentar novamente
          </Button>
        </div>
      )}

      {sentEmailsQuery.isSuccess && sentEmailsQuery.data.length === 0 && (
        <EmptyState
          description="Quando um e-mail de lembrete for enviado, o tipo e as datas aparecerão aqui."
          title="Nenhum e-mail enviado ainda"
        />
      )}

      {sentEmailsQuery.isSuccess && sentEmailsQuery.data.length > 0 && (
        <div className="sent-email-table-wrap">
          <table className="sent-email-table">
            <caption className="sr-only">E-mails de lembrete enviados</caption>
            <thead>
              <tr>
                <th scope="col">Tipo</th>
                <th scope="col">Data do evento</th>
                <th scope="col">Data do envio</th>
              </tr>
            </thead>
            <tbody>
              {sentEmailsQuery.data.map((item) => (
                <tr
                  key={`${item.tipo_evento}-${item.data_hora_evento}-${item.enviado_em}`}
                >
                  <td>
                    {item.tipo_evento === 'consulta' ? 'Consulta' : 'Exame'}
                  </td>
                  <td>{formatDateTime(item.data_hora_evento)}</td>
                  <td>{formatDateTime(item.enviado_em)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function SettingsPage() {
  return (
    <section className="settings-page">
      <header className="page-heading">
        <h1>Configurações</h1>
        <p>Preferências de lembretes para a sua família.</p>
      </header>

      <h2 className="settings-page__section-title">Lembretes</h2>
      <BrowserNotificationSettings />
      <EmailReminderSettings />
      <SentEmailHistory />
    </section>
  )
}
