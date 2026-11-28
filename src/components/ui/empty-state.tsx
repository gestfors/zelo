import { HeartHandshake, type LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

interface EmptyStateProps {
  title: string
  description: string
  icon?: LucideIcon
  action?: ReactNode
}

export function EmptyState({
  action,
  description,
  icon: Icon = HeartHandshake,
  title,
}: EmptyStateProps) {
  const titleId = useId()

  return (
    <section aria-labelledby={titleId} className="empty-state">
      <span className="empty-state__icon">
        <Icon aria-hidden="true" size={24} strokeWidth={1.8} />
      </span>
      <h2 id={titleId}>{title}</h2>
      <p>{description}</p>
      {action && <div className="empty-state__action">{action}</div>}
    </section>
  )
}
