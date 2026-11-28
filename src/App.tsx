import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './app/AppShell'
import { EmptyPage } from './app/EmptyPage'
import { HomePage } from './app/HomePage'
import { DesignShowcase } from './features/design-system/DesignShowcase'
import { LoginPage } from './features/auth/LoginPage'
import { GuestRoute, ProtectedRoute } from './features/auth/ProtectedRoute'

function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route
            path="consultas"
            element={
              <EmptyPage
                title="Consultas"
                description="As consultas aparecerão aqui quando esta área estiver disponível."
              />
            }
          />
          <Route
            path="exames"
            element={
              <EmptyPage
                title="Exames"
                description="Os exames aparecerão aqui quando esta área estiver disponível."
              />
            }
          />
          <Route
            path="calendario"
            element={
              <EmptyPage
                title="Calendário"
                description="A agenda da família aparecerá aqui quando esta área estiver disponível."
              />
            }
          />
          <Route
            path="pacientes"
            element={
              <EmptyPage
                title="Pacientes"
                description="Ainda não há pacientes cadastrados."
              />
            }
          />
          <Route
            path="pdf"
            element={
              <EmptyPage
                title="PDF"
                description="A geração de PDFs será disponibilizada em uma próxima etapa."
              />
            }
          />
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
