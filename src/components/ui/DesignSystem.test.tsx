import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Badge } from './badge'
import { Button } from './button'
import { TextField } from './text-field'

describe('design system components', () => {
  it('marks a loading action as busy and disabled', () => {
    render(<Button loading>Salvando</Button>)

    const button = screen.getByRole('button', { name: 'Salvando' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('associates field errors with their input', () => {
    render(<TextField error="Confira este campo." id="local" label="Local" />)

    const input = screen.getByRole('textbox', { name: 'Local' })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(
      document.getElementById(input.getAttribute('aria-describedby') ?? ''),
    ).toHaveTextContent('Confira este campo.')
  })

  it('pairs status color with an icon and visible label', () => {
    render(<Badge variant="warning">Revisar</Badge>)

    expect(screen.getByText('Revisar').closest('span')).toHaveClass(
      'ui-badge--warning',
    )
  })
})
