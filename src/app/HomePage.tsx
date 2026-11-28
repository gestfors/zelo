import { HeartHandshake } from 'lucide-react'
import { EmptyState } from '../components/ui/empty-state'

export function HomePage() {
  return (
    <>
      <header className="page-heading">
        <h1>Dashboard</h1>
        <p>Um lugar tranquilo para acompanhar a saúde de quem você ama.</p>
      </header>
      <EmptyState
        description="Consultas, exames e lembretes organizados com carinho, no seu tempo."
        icon={HeartHandshake}
        title="Seu espaço de cuidado começa aqui"
      />
    </>
  )
}
