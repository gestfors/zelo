import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthContext'
import {
  getPatientAccess,
  listMasterPatientRequests,
  listPatientEvents,
  listPatientRequests,
} from './access-api'

export function usePatientAccess() {
  const { session } = useAuth()
  const userId = session?.user.id

  return useQuery({
    queryKey: ['patient-access', userId],
    queryFn: () => {
      if (!userId) throw new Error('Sessão indisponível.')
      return getPatientAccess(userId)
    },
    enabled: Boolean(userId),
    retry: false,
  })
}

export function usePatientPortalEvents(patientId?: string) {
  return useQuery({
    queryKey: ['patient-events', patientId],
    queryFn: () => {
      if (!patientId) throw new Error('Perfil indisponível.')
      return listPatientEvents(patientId)
    },
    enabled: Boolean(patientId),
  })
}

export function usePatientRequests(patientId?: string) {
  return useQuery({
    queryKey: ['patient-requests', patientId],
    queryFn: () => {
      if (!patientId) throw new Error('Perfil indisponível.')
      return listPatientRequests(patientId)
    },
    enabled: Boolean(patientId),
  })
}

export function useMasterPatientRequests(patientIds: string[]) {
  const stablePatientIds = [...patientIds].sort()

  return useQuery({
    queryKey: ['patient-requests', 'master', stablePatientIds],
    queryFn: () => listMasterPatientRequests(stablePatientIds),
    enabled: patientIds.length > 0,
  })
}
