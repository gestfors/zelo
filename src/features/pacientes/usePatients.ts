import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import { listPatients } from './api'

export function usePatients() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['patients', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return listPatients(userId)
    },
    enabled: Boolean(userId),
  })
}
