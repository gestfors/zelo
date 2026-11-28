import { useQuery } from '@tanstack/react-query'
import { getUserProfile } from './api'

export function useUserProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['user-profile', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getUserProfile(userId)
    },
    enabled: Boolean(userId),
    staleTime: 45 * 60 * 1000,
  })
}
