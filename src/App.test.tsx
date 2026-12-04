import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { AuthContext, type AuthContextValue } from './features/auth/AuthContext'

const authenticated: AuthContextValue = {
  status: 'authenticated',
  session: null,
  signOut: vi.fn().mockResolvedValue(true),
}

const unauthenticated: AuthContextValue = {
  status: 'unauthenticated',
  session: null,
  signOut: vi.fn().mockResolvedValue(true),
}

function CurrentPath() {
  const { pathname } = useLocation()
  return <output data-testid="current-path">{pathname}</output>
}

function renderApp(
  initialPath: string,
  auth: AuthContextValue,
  queryClient = new QueryClient(),
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[initialPath]}>
          <App />
          <CurrentPath />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

describe('App routes and authentication', () => {
  it('redirects protected pages to login when there is no session', async () => {
    renderApp('/consultas', unauthenticated)

    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent('/login')
    })
    expect(
      screen.getByRole('heading', { name: 'Acesse o Zelo' }),
    ).toBeInTheDocument()
  })

  it('renders the monthly PDF selectors for an authenticated user', async () => {
    renderApp('/pdf', authenticated)

    expect(
      await screen.findByRole('heading', { name: 'PDF mensal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Mês' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Ano' })).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: 'Paciente' }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('navigation', { name: 'Navegação principal' }),
    ).toHaveLength(2)
  })

  it('renders the reminder center and reminder settings routes', async () => {
    const reminders = renderApp('/lembretes', authenticated)

    expect(
      await screen.findByRole('heading', { name: 'Lembretes' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ativos' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Histórico' }),
    ).toBeInTheDocument()

    reminders.unmount()
    renderApp('/configuracoes', authenticated)

    expect(
      await screen.findByRole('heading', { name: 'Configurações' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Notificações push' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Lembretes por e-mail' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'E-mails enviados' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Instalar o Zelo' }),
    ).toBeInTheDocument()
  })

  it('renders the patient portal and approval routes', async () => {
    const portal = renderApp('/paciente', authenticated)

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Perfil não encontrado' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()

    portal.unmount()
    renderApp('/solicitacoes-pacientes', authenticated)

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Solicitações de pacientes' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument()
  })

  it('hides cached data while offline and returns when connectivity resumes', async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      'onLine',
    )
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    })

    const queryClient = new QueryClient()
    queryClient.setQueryData(['health'], ['stale-data'])
    const rendered = renderApp('/login', unauthenticated, queryClient)

    try {
      expect(
        screen.getByRole('heading', { name: 'Sem conexão com a internet' }),
      ).toBeInTheDocument()
      expect(screen.queryByText('Acesse o Zelo')).toBeNull()
      await waitFor(() => {
        expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
      })

      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: true,
      })
      window.dispatchEvent(new Event('online'))

      expect(
        await screen.findByRole('heading', { name: 'Acesse o Zelo' }),
      ).toBeInTheDocument()
    } finally {
      rendered.unmount()
      if (originalDescriptor) {
        Object.defineProperty(navigator, 'onLine', originalDescriptor)
      } else {
        Reflect.deleteProperty(navigator, 'onLine')
      }
    }
  })

  it('does not expose public account registration', () => {
    renderApp('/login', unauthenticated)

    expect(
      screen.getByRole('heading', { name: 'Acesse o Zelo' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /criar conta/i })).toBeNull()
  })

  it('keeps the design showcase available only in development', async () => {
    renderApp('/__dev/design-system', authenticated)

    expect(
      await screen.findByRole('heading', { name: 'Design system' }),
    ).toBeInTheDocument()
  })
})
