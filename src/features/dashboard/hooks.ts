import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import { getLocalMonth } from '@/lib/dates'
import { getDashboardData } from './api'

export function useDashboard() {
  const { session } = useAuth()
  const userId = session?.user.id
  const month = getLocalMonth()

  return useQuery({
    queryKey: ['dashboard', userId, month],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getDashboardData(userId, month)
    },
    enabled: Boolean(userId),
  })
}
