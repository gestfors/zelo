import { HeartHandshake } from 'lucide-react'
import { EmptyState } from '../components/ui/empty-state'

interface EmptyPageProps {
  title: string
  description: string
}

export function EmptyPage({ description, title }: EmptyPageProps) {
  return (
    <>
      <header className="page-heading">
        <h1>{title}</h1>
      </header>
      <EmptyState
        description={description}
        icon={HeartHandshake}
        title="Ainda não há informações por aqui"
      />
    </>
  )
}
