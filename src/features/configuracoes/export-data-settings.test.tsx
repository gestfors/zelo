import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UserDataExportSettings } from './SettingsPage'

const { getUserDataBackup } = vi.hoisted(() => ({
  getUserDataBackup: vi.fn(),
}))

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ session: { user: { id: 'user-1' } } }),
}))

vi.mock('./export-data', () => ({
  downloadUserDataBackup: vi.fn(),
  getUserDataBackup,
}))

function renderExportSettings() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <UserDataExportSettings />
    </QueryClientProvider>,
  )
}

describe('user data export settings', () => {
  beforeEach(() => {
    getUserDataBackup.mockReset()
  })

  it('supports keyboard activation and announces a generic access error', async () => {
    const user = userEvent.setup()
    getUserDataBackup.mockRejectedValue(
      new Error('permission denied for table pacientes'),
    )
    renderExportSettings()

    expect(
      screen.getByRole('heading', { name: 'Exportar meus dados' }),
    ).toBeInTheDocument()
    const exportButton = screen.getByRole('button', {
      name: 'Baixar backup JSON',
    })

    await user.tab()
    expect(exportButton).toHaveFocus()
    await user.keyboard('{Enter}')

    const error = await screen.findByRole('alert')
    expect(error).toHaveTextContent('Não foi possível gerar o backup completo.')
    expect(error).not.toHaveTextContent('permission denied')
  })
})
