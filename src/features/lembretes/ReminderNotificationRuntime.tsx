import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useActiveReminders, useReminderSettings } from './hooks'
import {
  createReminderNotificationDispatcher,
  getGenericNotificationBody,
} from './notifications'
import { useNotificationPermission } from './useNotificationPermission'

const dispatchReminderNotifications = createReminderNotificationDispatcher()

function getLocalStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function ReminderNotificationRuntime() {
  const navigate = useNavigate()
  const remindersQuery = useActiveReminders()
  const settingsQuery = useReminderSettings()
  const { permission } = useNotificationPermission()
  const reminders = remindersQuery.data
  const refetchReminders = remindersQuery.refetch
  const warnedAboutStorage = useRef(false)
  const warnedAboutNotification = useRef(false)

  useEffect(() => {
    if (
      permission !== 'granted' ||
      settingsQuery.data?.notificacoes_ativas !== true ||
      !reminders ||
      document.visibilityState !== 'visible'
    ) {
      return
    }

    void dispatchReminderNotifications(reminders, {
      permission,
      storage: getLocalStorage(),
      createNotification: (reminder, tag) => {
        const notification = new window.Notification('Zelo', {
          body: getGenericNotificationBody(reminder),
          tag,
        })
        notification.onclick = () => {
          notification.close()
          window.focus()
          navigate('/lembretes')
        }
      },
    }).then((result) => {
      if (!result.persistenceAvailable && !warnedAboutStorage.current) {
        warnedAboutStorage.current = true
        toast.warning(
          'A prevenção de notificações repetidas ficará ativa somente enquanto esta aba estiver aberta.',
        )
      }
      if (result.failed > 0 && !warnedAboutNotification.current) {
        warnedAboutNotification.current = true
        toast.error('O navegador não conseguiu exibir um lembrete.')
      }
    })
  }, [navigate, permission, reminders, settingsQuery.data?.notificacoes_ativas])

  useEffect(() => {
    const refetchWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void refetchReminders()
      }
    }

    window.addEventListener('focus', refetchWhenVisible)
    document.addEventListener('visibilitychange', refetchWhenVisible)
    return () => {
      window.removeEventListener('focus', refetchWhenVisible)
      document.removeEventListener('visibilitychange', refetchWhenVisible)
    }
  }, [refetchReminders])

  return null
}
