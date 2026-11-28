import { useId, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  hint?: string
}

export function TextareaField({
  'aria-describedby': ariaDescribedBy,
  className,
  error,
  hint,
  id,
  label,
  ...textareaProps
}: TextareaFieldProps) {
  const generatedId = useId()
  const textareaId = id ?? generatedId
  const hintId = `${textareaId}-hint`
  const errorId = `${textareaId}-error`
  const describedBy = [ariaDescribedBy, hint && hintId, error && errorId]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="ui-field">
      <label className="ui-field__label" htmlFor={textareaId}>
        {label}
      </label>
      <textarea
        {...textareaProps}
        aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : undefined}
        className={cn('ui-field__input ui-field__textarea', className)}
        id={textareaId}
      />
      {hint && (
        <p className="ui-field__hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="ui-field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
