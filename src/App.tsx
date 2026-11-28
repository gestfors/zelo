import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { AppShell } from './app/AppShell'
import { HomePage } from './app/HomePage'
import { EventDetailPage } from './features/consultas-exames/EventDetailPage'
import { EventListPage } from './features/consultas-exames/EventListPage'
import { DesignShowcase } from './features/design-system/DesignShowcase'
import { CalendarPage } from './features/calendario/CalendarPage'
import { SettingsPage } from './features/configuracoes/SettingsPage'
import { RemindersPage } from './features/lembretes/RemindersPage'
import { PdfMonthlyPage } from './features/pdf/PdfMonthlyPage'
import { LoginPage } from './features/auth/LoginPage'
import { GuestRoute, ProtectedRoute } from './features/auth/ProtectedRoute'
import { PacientesPage } from './features/pacientes/PacientesPage'
import { OfflinePage } from './features/pwa/OfflinePage'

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
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="consultas" element={<EventListPage kind="consulta" />} />
          <Route
            path="consultas/:eventId"
            element={<ConsultationDetailRoute />}
          />
          <Route path="exames" element={<EventListPage kind="exame" />} />
          <Route path="exames/:eventId" element={<ExamDetailRoute />} />
          <Route path="calendario" element={<CalendarPage />} />
          <Route path="pacientes" element={<PacientesPage />} />
          <Route path="pdf" element={<PdfMonthlyPage />} />
          <Route path="lembretes" element={<RemindersPage />} />
          <Route path="configuracoes" element={<SettingsPage />} />
          {import.meta.env.DEV && (
            <Route path="__dev/design-system" element={<DesignShowcase />} />
          )}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
