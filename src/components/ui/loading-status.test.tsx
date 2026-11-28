import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LoadingStatus } from './loading-status'

describe('LoadingStatus', () => {
  it('announces loading content as a busy status', () => {
    render(
      <LoadingStatus className="loading" label="Carregando pacientes">
        <span>Conteúdo visual</span>
      </LoadingStatus>,
    )

    expect(
      screen.getByRole('status', { name: 'Carregando pacientes' }),
    ).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByText('Conteúdo visual')).toBeInTheDocument()
  })
})
