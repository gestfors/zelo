import {
  CircleCheck,
  CircleX,
  Clock3,
  Info,
  type LucideIcon,
  TriangleAlert,
} from 'lucide-react'
import { type HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'error' | 'info'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const icons: Record<BadgeVariant, LucideIcon> = {
  neutral: Clock3,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleX,
  info: Info,
}

export function Badge({
  children,
  className = '',
  variant = 'neutral',
  ...props
}: BadgeProps) {
  const Icon = icons[variant]

  return (
    <span
      {...props}
      className={cn('ui-badge', `ui-badge--${variant}`, className)}
    >
      <Icon aria-hidden="true" size={14} strokeWidth={2.2} />
      {children}
    </span>
  )
}
