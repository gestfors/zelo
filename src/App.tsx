import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AppShell } from './app/AppShell'
import { EmptyPage } from './app/EmptyPage'
import { HomePage } from './app/HomePage'
import { EventDetailPage } from './features/consultas-exames/EventDetailPage'
import { EventListPage } from './features/consultas-exames/EventListPage'
import { DesignShowcase } from './features/design-system/DesignShowcase'
import { CalendarPage } from './features/calendario/CalendarPage'
import { PdfPlaceholderPage } from './features/pdf/PdfPlaceholderPage'
import { LoginPage } from './features/auth/LoginPage'
import { GuestRoute, ProtectedRoute } from './features/auth/ProtectedRoute'
import { PacientesPage } from './features/pacientes/PacientesPage'

function ConsultationDetailRoute() {
  const { eventId = '' } = useParams()
  return <EventDetailPage eventId={eventId} kind="consulta" />
}

function ExamDetailRoute() {
  const { eventId = '' } = useParams()
  return <EventDetailPage eventId={eventId} kind="exame" />
}

function App() {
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
          <Route path="pdf" element={<PdfPlaceholderPage />} />
          <Route
            path="configuracoes"
            element={
              <EmptyPage
                title="Configurações"
                description="As preferências da família aparecerão aqui quando esta área estiver disponível."
              />
            }
          />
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
