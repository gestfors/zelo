import { lazy, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AppShell } from './app/AppShell'
import { LoginPage } from './features/auth/LoginPage'
import { GuestRoute, ProtectedRoute } from './features/auth/ProtectedRoute'
import { InviteAcceptancePage } from './features/auth/InviteAcceptancePage'
import { PatientRouteGuard } from './features/pacientes/PatientRouteGuard'
import { OfflinePage } from './features/pwa/OfflinePage'

const HomePage = lazy(() =>
  import('./app/HomePage').then(({ HomePage }) => ({ default: HomePage })),
)
const EventDetailPage = lazy(() =>
  import('./features/consultas-exames/EventDetailPage').then(
    ({ EventDetailPage }) => ({ default: EventDetailPage }),
  ),
)
const EventListPage = lazy(() =>
  import('./features/consultas-exames/EventListPage').then(
    ({ EventListPage }) => ({ default: EventListPage }),
  ),
)
const DesignShowcase = lazy(() =>
  import('./features/design-system/DesignShowcase').then(
    ({ DesignShowcase }) => ({ default: DesignShowcase }),
  ),
)
const CalendarPage = lazy(() =>
  import('./features/calendario/CalendarPage').then(({ CalendarPage }) => ({
    default: CalendarPage,
  })),
)
const SettingsPage = lazy(() =>
  import('./features/configuracoes/SettingsPage').then(({ SettingsPage }) => ({
    default: SettingsPage,
  })),
)
const RemindersPage = lazy(() =>
  import('./features/lembretes/RemindersPage').then(({ RemindersPage }) => ({
    default: RemindersPage,
  })),
)
const PdfMonthlyPage = lazy(() =>
  import('./features/pdf/PdfMonthlyPage').then(({ PdfMonthlyPage }) => ({
    default: PdfMonthlyPage,
  })),
)
const PacientesPage = lazy(() =>
  import('./features/pacientes/PacientesPage').then(({ PacientesPage }) => ({
    default: PacientesPage,
  })),
)
const PatientPortalPage = lazy(() =>
  import('./features/pacientes/PatientPortalPage').then(
    ({ PatientPortalPage }) => ({ default: PatientPortalPage }),
  ),
)
const PatientApprovalPage = lazy(() =>
  import('./features/pacientes/PatientApprovalPage').then(
    ({ PatientApprovalPage }) => ({ default: PatientApprovalPage }),
  ),
)

function ConsultationDetailRoute() {
  const { eventId = '' } = useParams()
  return <EventDetailPage eventId={eventId} kind="consulta" />
}

function ExamDetailRoute() {
  const { eventId = '' } = useParams()
  return <EventDetailPage eventId={eventId} kind="exame" />
}

function App() {
  const queryClient = useQueryClient()
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (!isOnline) queryClient.clear()
  }, [isOnline, queryClient])

  if (!isOnline) {
    return (
      <OfflinePage onCheckConnection={() => setIsOnline(navigator.onLine)} />
    )
  }

  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<PatientRouteGuard />}>
          <Route path="convite/aceitar" element={<InviteAcceptancePage />} />
        </Route>
        <Route element={<PatientRouteGuard />}>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route
              path="consultas"
              element={<EventListPage kind="consulta" />}
            />
            <Route
              path="consultas/:eventId"
              element={<ConsultationDetailRoute />}
            />
            <Route path="exames" element={<EventListPage kind="exame" />} />
            <Route path="exames/:eventId" element={<ExamDetailRoute />} />
            <Route path="calendario" element={<CalendarPage />} />
            <Route path="pacientes" element={<PacientesPage />} />
            <Route path="paciente" element={<PatientPortalPage />} />
            <Route
              path="solicitacoes-pacientes"
              element={<PatientApprovalPage />}
            />
            <Route path="pdf" element={<PdfMonthlyPage />} />
            <Route path="lembretes" element={<RemindersPage />} />
            <Route path="configuracoes" element={<SettingsPage />} />
            {import.meta.env.DEV && (
              <Route path="__dev/design-system" element={<DesignShowcase />} />
            )}
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
