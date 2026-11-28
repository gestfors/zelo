import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import { listPdfPatients, listPdfScheduleEvents } from './api'

export function usePdfPatients() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['pdf-patients', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return listPdfPatients(userId)
    },
    enabled: Boolean(userId),
  })
}

export function usePdfSchedule(month: string, patientId: string) {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['pdf-schedule', userId, month, patientId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return listPdfScheduleEvents(userId, month, patientId || undefined)
    },
    enabled: Boolean(userId),
  })
}
