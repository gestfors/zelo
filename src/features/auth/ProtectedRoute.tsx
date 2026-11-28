import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

function SessionLoading() {
  return (
    <main className="auth-loading" role="status">
      Verificando sua sessão…
    </main>
  )
}

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <SessionLoading />
  if (status !== 'authenticated') {
    return (
      <Navigate
        replace
        to="/login"
        state={{ from: { pathname: location.pathname } }}
      />
    )
  }

  return <Outlet />
}

export function GuestRoute() {
  const { status } = useAuth()

  if (status === 'loading') return <SessionLoading />
  if (status === 'authenticated') return <Navigate replace to="/" />

  return <Outlet />
}
