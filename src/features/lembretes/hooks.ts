import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import type { ReminderSettingsFormValues } from '@/features/configuracoes/schema'
import {
  getReminderData,
  getReminderHistory,
  getReminderSettings,
  getSentEmailReminders,
  saveBrowserNotificationPreference,
  saveReminderSettings,
  saveReminderState,
} from './api'
import { getActiveReminders, type Reminder } from './model'

export function useActiveReminders() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['reminders', userId],
    queryFn: async () => {
      if (!userId) throw new Error('Sessão indisponível.')

      const now = new Date()
      const data = await getReminderData(userId, now)
      return getActiveReminders(
        data.consultations,
        data.exams,
        data.preferences,
        data.dismissed,
        now,
      )
    },
    enabled: Boolean(userId),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })
}

export function useReminderHistory() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['reminder-history', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getReminderHistory(userId)
    },
    enabled: Boolean(userId),
  })
}

export function useReminderSettings() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['reminder-settings', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getReminderSettings(userId)
    },
    enabled: Boolean(userId),
  })
}

export function useSentEmailReminders() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['sent-email-reminders', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getSentEmailReminders(userId)
    },
    enabled: Boolean(userId),
  })
}

export function useSaveReminderSettings() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const userId = session?.user.id

  return useMutation({
    mutationFn: (values: ReminderSettingsFormValues) => {
      if (!userId) throw new Error('Sessão indisponível.')
      return saveReminderSettings(userId, values)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['reminder-settings', userId],
      })
    },
  })
}

export function useSaveBrowserNotificationPreference() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const userId = session?.user.id

  return useMutation({
    mutationFn: (active: boolean) => {
      if (!userId) throw new Error('Sessão indisponível.')
      return saveBrowserNotificationPreference(userId, active)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['reminder-settings', userId],
      })
    },
  })
}

export function useReminderStateAction() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const userId = session?.user.id

  return useMutation({
    mutationFn: ({
      reminder,
      action,
    }: {
      reminder: Reminder
      action: 'read' | 'snooze'
    }) => {
      if (!userId) throw new Error('Sessão indisponível.')
      return saveReminderState(userId, reminder, action, new Date())
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['reminder-history'] }),
      ])
    },
  })
}
