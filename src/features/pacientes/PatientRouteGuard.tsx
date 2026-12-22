import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { useOwnPatientAccessLink } from './access-hooks'
import { patientRedirectPath } from './access-state'

/**
 * Camada de interface da navegação restrita: conta de paciente vinculado só
 * alcança o portal (ou a conclusão do convite, enquanto aguarda aceite).
 * A barreira real dos dados continua sendo a RLS no banco.
 *
 * Se a consulta do vínculo falhar (por exemplo, frontend publicado antes da
 * migration do ciclo de vida), a navegação é liberada para não travar contas
 * familiares; a RLS segue protegendo os dados.
 */
export function PatientRouteGuard() {
  const { session } = useAuth()
  const location = useLocation()
  const linkQuery = useOwnPatientAccessLink()
  const isAdmin = session?.user.app_metadata.zelo_role === 'admin'

  if (!isAdmin && linkQuery.isLoading) {
    return (
      <main className="auth-loading" role="status">
        Verificando seu acesso…
      </main>
    )
  }

  const redirectPath = patientRedirectPath({
    isAdmin,
    linkState: linkQuery.data?.state ?? null,
    pathname: location.pathname,
  })

  if (redirectPath) {
    return <Navigate replace to={redirectPath} />
  }

  return <Outlet />
}
