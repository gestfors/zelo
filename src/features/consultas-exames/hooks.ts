import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import {
  getEvent,
  getEventSuggestions,
  listEvents,
  type EventFilters,
  type EventKind,
} from './api'

export function useEvents(kind: EventKind, filters: EventFilters) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['events', kind, userId, filters],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return listEvents(userId, kind, filters)
    },
    enabled: Boolean(userId),
  })
}

export function useEvent(kind: EventKind, eventId: string) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['event', kind, userId, eventId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getEvent(userId, kind, eventId)
    },
    enabled: Boolean(userId && eventId),
  })
}

export function useEventSuggestions(enabled: boolean) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['event-suggestions', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getEventSuggestions(userId)
    },
    enabled: Boolean(userId && enabled),
    staleTime: 60_000,
  })
}
