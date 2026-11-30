import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import {
  Bell,
  BellOff,
  Download,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingStatus } from '@/components/ui/loading-status'
import { TextField } from '@/components/ui/text-field'
import { TextareaField } from '@/components/ui/textarea-field'
import {
  useReminderSettings,
  useSaveReminderSettings,
  useSentEmailReminders,
} from '@/features/lembretes/hooks'
import type { BrowserNotificationPermission } from '@/features/lembretes/notifications'
import {
  disableWebPush,
  enableWebPush,
  getCurrentPushSubscription,
  isInstalledPwa,
  supportsWebPush,
} from '@/features/lembretes/push-subscriptions'
import { useNotificationPermission } from '@/features/lembretes/useNotificationPermission'
import {
  reminderSettingsSchema,
  type ReminderSettingsFormInput,
  type ReminderSettingsFormValues,
} from './schema'
import { formatDateTime } from '@/lib/dates'
import {
  DEFAULT_WHATSAPP_TEMPLATE,
  renderWhatsAppTemplate,
} from '@/features/whatsapp/model'
import {
  whatsAppTemplateFormSchema,
  type WhatsAppTemplateFormInput,
  type WhatsAppTemplateFormValues,
} from '@/features/whatsapp/schema'
import { useSaveWhatsAppTemplate } from '@/features/whatsapp/hooks'
import { PwaInstallSettings } from '@/features/pwa/PwaInstallSettings'
import { useAuth } from '@/features/auth/AuthContext'
import { downloadUserDataBackup, getUserDataBackup } from './export-data'
import { InviteUserSettings } from './InviteUserSettings'
import { PasswordChangeSettings } from './PasswordChangeSettings'
import { ProfileSettings } from '@/features/perfil/ProfileSettings'

const whatsAppPreview = {
  paciente: 'Exemplo de paciente',
  tipo: 'exame',
  medico: 'Dra. Exemplo',
  especialidade: '',
  exame: 'Hemograma completo',
  data: 'quarta-feira, 2 de dezembro de 2026',
  hora: '10:30',
  local: 'Clínica de exemplo',
  preparo: 'Jejum de 8 horas',
}

const permissionLabels: Record<BrowserNotificationPermission, string> = {
  default: 'Não solicitada',
  granted: 'Permitida',
  denied: 'Bloqueada',
  unsupported: 'Indisponível neste navegador',
}

function BrowserNotificationSettings() {
  const { permission, refreshPermission } = useNotificationPermission()
  const [isRequesting, setIsRequesting] = useState(false)
  const [isChecking, setIsChecking] = useState(true)
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    let active = true
    setInstalled(isInstalledPwa())
    void getCurrentPushSubscription()
      .then((subscription) => {
        if (active) setIsSubscribed(Boolean(subscription))
      })
      .catch(() => {
        if (active) setIsSubscribed(false)
      })
      .finally(() => {
        if (active) setIsChecking(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleEnable() {
    setIsRequesting(true)
    try {
      await enableWebPush()
      setIsSubscribed(true)
      refreshPermission()
      toast.success('Notificações push ativadas neste dispositivo.')
    } catch (error) {
      refreshPermission()
      if (
        error instanceof Error &&
        error.message.startsWith('PUSH_PERMISSION_')
      ) {
        toast.error('Permita as notificações nas configurações do navegador.')
      } else if (
        error instanceof Error &&
        error.message === 'PUSH_REQUIRES_INSTALL'
      ) {
        toast.error(
          'Instale o Zelo na Tela inicial para ativar no iPhone ou iPad.',
        )
      } else if (
        error instanceof Error &&
        error.message === 'PUSH_NOT_CONFIGURED'
      ) {
        toast.error('O Web Push ainda não foi configurado neste ambiente.')
      } else {
        toast.error('Não foi possível ativar o Web Push. Tente novamente.')
      }
    } finally {
      setIsRequesting(false)
    }
  }

  async function handleDisable() {
    setIsRequesting(true)
    try {
      await disableWebPush()
      setIsSubscribed(false)
      toast.success('Notificações push desativadas neste dispositivo.')
    } catch {
      toast.error(
        'Não foi possível desativar as notificações. Tente novamente.',
      )
    } finally {
      setIsRequesting(false)
    }
  }

  const supported = supportsWebPush()
  const isBusy = isRequesting || isChecking

  return (
    <section aria-labelledby="browser-notifications-title">
      <Card className="notification-settings">
        <div className="notification-settings__heading">
          <span className="notification-settings__icon">
            <Bell aria-hidden="true" size={22} />
          </span>
          <div>
            <h3 id="browser-notifications-title">Notificações push</h3>
            <p>
              Permissão atual: <strong>{permissionLabels[permission]}</strong>
            </p>
          </div>
        </div>

        <div className="notification-settings__copy">
          <p>
            O Zelo envia uma notificação genérica, sem nomes, consultas, exames,
            locais ou informações clínicas.
          </p>
          <p className="notification-settings__notice">
            Com o app instalado e a permissão concedida, o navegador pode
            receber avisos mesmo com o Zelo fechado. O cron do Supabase verifica
            lembretes a cada 30 minutos, então o envio pode atrasar até cerca de
            30 minutos e depende do navegador e do sistema operacional.
          </p>
          <p className="notification-settings__privacy">
            <ShieldCheck aria-hidden="true" size={17} /> As inscrições ficam
            protegidas no Supabase e são associadas a esta conta.
          </p>
        </div>

        {isChecking && (
          <LoadingStatus
            className="data-skeleton notification-settings__skeleton"
            label="Verificando notificações"
          />
        )}

        {!supported && (
          <p className="notification-settings__status">
            Este navegador não oferece Web Push. Use um navegador compatível.
          </p>
        )}

        {supported && permission === 'denied' && (
          <p className="notification-settings__status">
            A permissão está bloqueada. Para alterá-la, abra as configurações de
            privacidade deste site no navegador.
          </p>
        )}

        {supported &&
          !installed &&
          /iPhone|iPad|iPod/.test(navigator.userAgent) && (
            <p className="notification-settings__status">
              No iPhone ou iPad, adicione o Zelo à Tela de Início e abra o app
              instalado antes de ativar as notificações.
            </p>
          )}

        {supported &&
          permission !== 'denied' &&
          !isChecking &&
          (isSubscribed ? (
            <Button
              disabled={isBusy}
              loading={isRequesting}
              onClick={() => void handleDisable()}
              variant="outline"
            >
              <BellOff aria-hidden="true" size={17} />
              Desativar neste dispositivo
            </Button>
          ) : (
            <Button
              disabled={isBusy}
              loading={isRequesting}
              onClick={() => void handleEnable()}
            >
              <Bell aria-hidden="true" size={17} />
              Ativar notificações push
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
              fechado, até cerca de 30 minutos após o horário mínimo
              configurado. Ele depende do Supabase estar ativo.
            </p>
          </div>
        </header>

        <p className="email-reminder-settings__note">
          As mensagens contêm somente tipo de compromisso, paciente, data e
          horário. Não incluem preparo, local ou dados clínicos.
        </p>

        {settingsQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton-list"
            label="Carregando configurações de e-mail"
          >
            <div className="data-skeleton" />
          </LoadingStatus>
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
                hint="O cron verifica os lembretes a cada 30 minutos, no fuso de São Paulo."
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
        <LoadingStatus
          className="data-skeleton-list"
          label="Carregando e-mails enviados"
        >
          <div className="data-skeleton" />
          <div className="data-skeleton" />
        </LoadingStatus>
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

function WhatsAppTemplateSettings() {
  const settingsQuery = useReminderSettings()
  const saveTemplate = useSaveWhatsAppTemplate()
  const {
    formState: { errors, isDirty },
    handleSubmit,
    register,
    reset,
    setValue,
    control,
  } = useForm<WhatsAppTemplateFormInput, unknown, WhatsAppTemplateFormValues>({
    resolver: zodResolver(whatsAppTemplateFormSchema),
    defaultValues: { template_whatsapp: DEFAULT_WHATSAPP_TEMPLATE },
  })

  useEffect(() => {
    if (!settingsQuery.data) return
    reset({
      template_whatsapp:
        settingsQuery.data.template_whatsapp || DEFAULT_WHATSAPP_TEMPLATE,
    })
  }, [reset, settingsQuery.data])

  const currentTemplate = useWatch({ control, name: 'template_whatsapp' }) ?? ''
  const preview = renderWhatsAppTemplate(currentTemplate, whatsAppPreview)
  const onSubmit = handleSubmit(({ template_whatsapp }) => {
    saveTemplate.mutate(template_whatsapp, {
      onSuccess: () => toast.success('Modelo de mensagem salvo.'),
      onError: () =>
        toast.error('Não foi possível salvar o modelo. Tente novamente.'),
    })
  })

  return (
    <section aria-labelledby="whatsapp-template-title">
      <Card className="whatsapp-template-settings">
        <header className="settings-section__header">
          <div className="whatsapp-template-settings__heading">
            <span className="notification-settings__icon">
              <MessageCircle aria-hidden="true" size={21} />
            </span>
            <div>
              <h3 id="whatsapp-template-title">Modelo para WhatsApp</h3>
              <p>
                Personalize o texto que será preparado ao abrir a conversa.
                Nenhuma mensagem é enviada automaticamente.
              </p>
            </div>
          </div>
        </header>

        <p className="whatsapp-template-settings__hint">
          Variáveis disponíveis: {`{paciente}`}, {`{tipo}`}, {`{medico}`},{' '}
          {`{especialidade}`}, {`{exame}`}, {`{data}`}, {`{hora}`}, {`{local}`}{' '}
          e {`{preparo}`}. Campos vazios removem a linha inteira; mantenha
          variáveis opcionais em linhas separadas.
        </p>

        {settingsQuery.isLoading && (
          <LoadingStatus
            className="data-skeleton"
            label="Carregando modelo do WhatsApp"
          />
        )}

        {settingsQuery.isError && (
          <div className="data-error" role="alert">
            <p>Não foi possível carregar o modelo de mensagem.</p>
            <Button
              onClick={() => void settingsQuery.refetch()}
              variant="outline"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {settingsQuery.isSuccess && (
          <form
            className="whatsapp-template-form"
            onSubmit={(event) => void onSubmit(event)}
          >
            <TextareaField
              error={errors.template_whatsapp?.message}
              label="Texto da mensagem"
              rows={9}
              {...register('template_whatsapp')}
            />

            <div className="whatsapp-template-preview">
              <h4>Prévia</h4>
              <p>
                Exemplo de mensagem para um exame. Campos sem valor e suas
                linhas são omitidos.
              </p>
              {preview ? (
                <pre aria-live="polite">{preview}</pre>
              ) : (
                <div className="whatsapp-template-preview__empty">
                  A prévia aparecerá quando houver texto válido.
                </div>
              )}
            </div>

            <div className="whatsapp-template-form__actions">
              <Button
                disabled={saveTemplate.isPending}
                onClick={() => {
                  setValue('template_whatsapp', DEFAULT_WHATSAPP_TEMPLATE, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }}
                type="button"
                variant="outline"
              >
                Restaurar texto padrão
              </Button>
              <Button
                disabled={!isDirty || saveTemplate.isPending}
                loading={saveTemplate.isPending}
                type="submit"
              >
                Salvar modelo
              </Button>
            </div>
          </form>
        )}
      </Card>
    </section>
  )
}

export function UserDataExportSettings() {
  const { session } = useAuth()
  const exportMutation = useMutation({
    mutationFn: async () => {
      const userId = session?.user.id
      if (!userId) throw new Error('SESSION_UNAVAILABLE')

      const backup = await getUserDataBackup(userId)
      downloadUserDataBackup(backup)
    },
  })

  return (
    <section aria-labelledby="user-data-export-title">
      <Card className="data-export-settings">
        <header className="settings-section__header">
          <div>
            <h3 id="user-data-export-title">Exportar meus dados</h3>
            <p>
              Gere um arquivo JSON local com pacientes, consultas, exames e
              metadados dos anexos da sua conta.
            </p>
          </div>
        </header>

        <div className="data-export-settings__notice">
          <p>
            O backup não inclui os arquivos anexados, URLs assinadas nem
            credenciais. O arquivo é gerado neste dispositivo e não é enviado
            para outro serviço.
          </p>
          <p>
            Ele contém informações sensíveis de saúde. Guarde o backup somente
            em um local seguro e protegido.
          </p>
        </div>

        {exportMutation.isError && (
          <p className="form-note form-note--error" role="alert">
            Não foi possível gerar o backup completo. Verifique a conexão e o
            acesso da sua conta aos dados e tente novamente.
          </p>
        )}
        {exportMutation.isSuccess && (
          <p className="data-export-settings__feedback" role="status">
            Arquivo JSON gerado. Confira a pasta de downloads do navegador.
          </p>
        )}

        <Button
          loading={exportMutation.isPending}
          onClick={() => exportMutation.mutate()}
        >
          <Download aria-hidden="true" size={17} />
          {exportMutation.isPending
            ? 'Preparando backup…'
            : 'Baixar backup JSON'}
        </Button>
      </Card>
    </section>
  )
}

export function SettingsPage() {
  return (
    <section className="settings-page">
      <header className="page-heading settings-page__heading">
        <span className="settings-page__eyebrow">Preferências da família</span>
        <h1>Configurações</h1>
        <p>Preferências do aplicativo e dados da sua família.</p>
      </header>

      <section
        aria-labelledby="settings-profile-heading"
        className="settings-page__group"
      >
        <h2
          className="settings-page__section-title"
          id="settings-profile-heading"
        >
          Perfil
        </h2>
        <ProfileSettings />
      </section>

      <section
        aria-labelledby="settings-account-heading"
        className="settings-page__group"
      >
        <h2
          className="settings-page__section-title"
          id="settings-account-heading"
        >
          Conta e segurança
        </h2>
        <PasswordChangeSettings />
        <InviteUserSettings />
      </section>

      <section
        aria-labelledby="settings-data-heading"
        className="settings-page__group"
      >
        <h2 className="settings-page__section-title" id="settings-data-heading">
          Dados e privacidade
        </h2>
        <UserDataExportSettings />
      </section>

      <section
        aria-labelledby="settings-reminders-heading"
        className="settings-page__group"
      >
        <h2
          className="settings-page__section-title"
          id="settings-reminders-heading"
        >
          Lembretes
        </h2>
        <WhatsAppTemplateSettings />
        <BrowserNotificationSettings />
        <EmailReminderSettings />
        <SentEmailHistory />
      </section>

      <section
        aria-labelledby="settings-app-heading"
        className="settings-page__group"
      >
        <h2 className="settings-page__section-title" id="settings-app-heading">
          Aplicativo
        </h2>
        <PwaInstallSettings />
      </section>
    </section>
  )
}
