import {
  CalendarDays,
  CalendarHeart,
  FileHeart,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings2,
  UsersRound,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { LoadingStatus } from '@/components/ui/loading-status'
import { useAuth } from '@/features/auth/AuthContext'
import { ReminderBell } from '@/features/lembretes/ReminderBell'
import { ReminderNotificationRuntime } from '@/features/lembretes/ReminderNotificationRuntime'

interface NavigationItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const desktopNavigation: NavigationItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/consultas', label: 'Consultas', icon: CalendarHeart },
  { to: '/exames', label: 'Exames', icon: FileHeart },
  { to: '/calendario', label: 'Calendário', icon: CalendarDays },
  { to: '/pacientes', label: 'Pacientes', icon: UsersRound },
  { to: '/pdf', label: 'PDF', icon: FileText },
  { to: '/configuracoes', label: 'Configurações', icon: Settings2 },
]

const mobileNavigation = desktopNavigation.slice(0, 5)

function NavigationLink({ item }: { item: NavigationItem }) {
  const Icon = item.icon

  return (
    <NavLink
      className={({ isActive }) =>
        isActive ? 'nav-link nav-link--active' : 'nav-link'
      }
      end={item.end}
      to={item.to}
    >
      <Icon
        aria-hidden="true"
        className="nav-icon"
        size={19}
        strokeWidth={1.9}
      />
      <span>{item.label}</span>
    </NavLink>
  )
}

export function AppShell() {
  const { signOut } = useAuth()
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    setIsSigningOut(true)
    try {
      const succeeded = await signOut()
      if (!succeeded) {
        toast.error('Não foi possível sair agora. Tente novamente.')
        return
      }
      toast.success('Você saiu da sua conta.')
    } catch {
      toast.error('Não foi possível sair agora. Tente novamente.')
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <Link aria-label="Zelo, início" className="brand-lockup" to="/">
          <span className="brand-wordmark">Zelo</span>
          <span className="brand-caption">cuidados da família</span>
        </Link>
        <p className="nav-section-label">Menu</p>
        <nav aria-label="Navegação principal" className="primary-nav">
          {desktopNavigation.map((item) => (
            <NavigationLink item={item} key={item.to} />
          ))}
          {import.meta.env.DEV && (
            <NavLink
              className="nav-link dev-nav-link"
              to="/__dev/design-system"
            >
              <WandSparkles
                aria-hidden="true"
                className="nav-icon"
                size={19}
                strokeWidth={1.9}
              />
              <span>Design system</span>
            </NavLink>
          )}
        </nav>
        <p className="sidebar-footer">Um espaço de cuidado, feito com calma.</p>
      </aside>

      <div className="app-frame">
        <header className="app-topbar">
          <div className="topbar-left">
            <Link aria-label="Zelo, início" className="topbar-brand" to="/">
              Zelo
            </Link>
            <p className="topbar-copy">Cuidados da família</p>
          </div>
          <div className="topbar-actions">
            <ReminderBell />
            <NavLink aria-label="PDF" className="topbar-mobile-link" to="/pdf">
              <FileText aria-hidden="true" size={19} />
              <span className="sr-only">PDF</span>
            </NavLink>
            <NavLink
              aria-label="Configurações"
              className="topbar-mobile-link"
              to="/configuracoes"
            >
              <Settings2 aria-hidden="true" size={19} />
              <span className="sr-only">Configurações</span>
            </NavLink>
            <Button
              aria-label="Sair da conta"
              className="topbar-logout"
              loading={isSigningOut}
              onClick={handleSignOut}
              title="Sair da conta"
              variant="ghost"
            >
              {!isSigningOut && <LogOut aria-hidden="true" size={18} />}
              <span className="topbar-logout__label">
                {isSigningOut ? 'Saindo…' : 'Sair'}
              </span>
            </Button>
          </div>
        </header>
        <main className="app-content" id="main-content" tabIndex={-1}>
          <Suspense
            fallback={
              <LoadingStatus
                className="data-skeleton-list"
                label="Carregando página"
              >
                <div className="data-skeleton" />
              </LoadingStatus>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <ReminderNotificationRuntime />

      <nav aria-label="Navegação principal" className="mobile-nav">
        {mobileNavigation.map((item) => (
          <NavigationLink item={item} key={item.to} />
        ))}
      </nav>
    </div>
  )
}
