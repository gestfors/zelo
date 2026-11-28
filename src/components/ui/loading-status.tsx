import type { ReactNode } from 'react'

interface LoadingStatusProps {
  label: string
  className: string
  children?: ReactNode
}

export function LoadingStatus({
  children,
  className,
  label,
}: LoadingStatusProps) {
  return (
    <div
      aria-label={label}
      aria-busy="true"
      aria-live="polite"
      className={className}
      role="status"
    >
      {children}
    </div>
  )
}
