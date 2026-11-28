import { type HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

interface CardProps extends HTMLAttributes<HTMLElement> {
  interactive?: boolean
}

export function Card({
  children,
  className = '',
  interactive = false,
  ...props
}: CardProps) {
  const classes = cn(
    'ui-card',
    interactive ? 'ui-card--interactive' : undefined,
    className,
  )

  return (
    <article {...props} className={classes}>
      {children}
    </article>
  )
}
