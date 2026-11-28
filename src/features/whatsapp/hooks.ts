import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import type { EventKind } from '@/features/consultas-exames/api'
import { saveWhatsAppSentAt, saveWhatsAppTemplate } from './api'

export function useSaveWhatsAppTemplate() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const userId = session?.user.id

  return useMutation({
    mutationFn: (template: string) => {
      if (!userId) throw new Error('Sessão indisponível.')
      return saveWhatsAppTemplate(userId, template)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['reminder-settings', userId],
      })
    },
  })
}

export function useUpdateWhatsAppSentAt() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const userId = session?.user.id

  return useMutation({
    mutationFn: ({
      kind,
      eventId,
      sentAt,
    }: {
      kind: EventKind
      eventId: string
      sentAt: string | null
    }) => {
      if (!userId) throw new Error('Sessão indisponível.')
      return saveWhatsAppSentAt(userId, kind, eventId, sentAt)
    },
    onSuccess: async (_result, { kind }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event', kind] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
    },
  })
}
