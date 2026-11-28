import { LoaderCircle } from 'lucide-react'
import { type ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export type ButtonVariant =
  'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'small' | 'default' | 'large'
  loading?: boolean
}

export function Button({
  children,
  className = '',
  disabled,
  loading = false,
  size = 'default',
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  const classes = cn(
    'ui-button',
    `ui-button--${variant}`,
    size !== 'default' ? `ui-button--${size}` : undefined,
    className,
  )

  return (
    <button
      {...props}
      aria-busy={loading || undefined}
      className={classes}
      disabled={disabled || loading}
      type={type}
    >
      {loading && (
        <LoaderCircle
          aria-hidden="true"
          className="ui-button__spinner"
          size={16}
        />
      )}
      {children}
    </button>
  )
}
