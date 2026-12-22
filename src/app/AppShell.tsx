import {
  CalendarDays,
  CalendarHeart,
  ClipboardCheck,
  Ellipsis,
  FileHeart,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings2,
  UserRound,
  UserRoundCheck,
  UsersRound,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react'
import { Suspense, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { LoadingStatus } from '@/components/ui/loading-status'
import { useAuth } from '@/features/auth/AuthContext'
import { ReminderBell } from '@/features/lembretes/ReminderBell'
import { disableWebPush } from '@/features/lembretes/push-subscriptions'
import { useUserProfile } from '@/features/perfil/hooks'
import { useOwnPatientAccessLink } from '@/features/pacientes/access-hooks'
import { isPatientOnlyAccount } from '@/features/pacientes/access-state'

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
  {
    to: '/solicitacoes-pacientes',
    label: 'Solicitações',
    icon: ClipboardCheck,
  },
  { to: '/configuracoes', label: 'Configurações', icon: Settings2 },
]

const mobileNavigation = desktopNavigation.slice(0, 4)
const secondaryMobileNavigation = desktopNavigation.slice(4, 7)
const mobileSettingsNavigation = desktopNavigation[7]
const patientPortalNavigationItem: NavigationItem = {
  to: '/paciente',
  label: 'Meu perfil e agenda',
  icon: UserRoundCheck,
}

function NavigationLink({
  iconOnly = false,
  item,
  onNavigate,
  suppressActive = false,
}: {
  iconOnly?: boolean
  item: NavigationItem
  onNavigate?: () => void
  suppressActive?: boolean
}) {
  const Icon = item.icon

  return (
    <NavLink
      aria-label={iconOnly ? item.label : undefined}
      className={({ isActive }) =>
        iconOnly
          ? `mobile-nav-item${isActive && !suppressActive ? ' mobile-nav-item--active' : ''}`
          : isActive
            ? 'nav-link nav-link--active'
            : 'nav-link'
      }
      end={item.end}
      onClick={onNavigate}
      to={item.to}
    >
      <Icon
        aria-hidden="true"
        className="nav-icon"
        size={19}
        strokeWidth={1.9}
      />
      <span className={iconOnly ? 'sr-only' : undefined}>{item.label}</span>
    </NavLink>
  )
}

function getMobileNavigationIndex(pathname: string) {
  if (pathname === '/') return 0
  if (pathname.startsWith('/consultas')) return 1
  if (pathname.startsWith('/exames')) return 2
  if (pathname.startsWith('/calendario')) return 3
  if (
    pathname.startsWith('/pacientes') ||
    pathname.startsWith('/pdf') ||
    pathname.startsWith('/solicitacoes-pacientes') ||
    pathname.startsWith('/paciente')
  ) {
    return 4
  }
  return 5
}

export function AppShell() {
  const { session, signOut } = useAuth()
  const location = useLocation()
  const patientLinkQuery = useOwnPatientAccessLink()
  const [isSigningOut, setIsSigningOut] = useState(false)
  // Menu "Mais" aberto para uma rota específica; ao navegar, fecha sozinho.
  const [moreNavigationPath, setMoreNavigationPath] = useState<string | null>(
    null,
  )
  const showMoreNavigation = moreNavigationPath === location.pathname
  const setShowMoreNavigation = (open: boolean) =>
    setMoreNavigationPath(open ? location.pathname : null)
  const moreNavigationButtonRef = useRef<HTMLButtonElement>(null)
  const profileQuery = useUserProfile(session?.user.id)
  const email = session?.user.email ?? ''
  const fallbackName = (() => {
    const fullName = session?.user.user_metadata.full_name
    const name = session?.user.user_metadata.name
    if (typeof fullName === 'string' && fullName.trim()) return fullName.trim()
    if (typeof name === 'string' && name.trim()) return name.trim()
    return email.split('@')[0] || 'Minha conta'
  })()
  const profileName = profileQuery.data?.profile?.nome || fallbackName
  const avatarUrl = profileQuery.data?.avatarUrl
  const initials = profileName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('pt-BR'))
    .join('')
  const pageMobileIndex = getMobileNavigationIndex(location.pathname)
  const mobileActiveIndex = showMoreNavigation ? 4 : pageMobileIndex
  const isAdmin = session?.user.app_metadata.zelo_role === 'admin'
  // Conta de paciente vinculado vê só o portal; a RLS é a barreira dos dados,
  // esta é a camada de interface. Se a consulta do vínculo falhar, mantém a
  // navegação familiar para não travar o master.
  const isPatientOnly = isPatientOnlyAccount({
    isAdmin,
    linkState: patientLinkQuery.data?.state ?? null,
  })
  const homePath = isPatientOnly ? '/paciente' : '/'
  const sidebarNavigation = isPatientOnly
    ? [patientPortalNavigationItem]
    : desktopNavigation
  const overflowNavigation = secondaryMobileNavigation

  function closeMoreNavigationAndFocusTrigger() {
    setShowMoreNavigation(false)
    window.requestAnimationFrame(() => {
      moreNavigationButtonRef.current?.focus({ preventScroll: true })
    })
  }

  async function handleSignOut() {
    setIsSigningOut(true)
    try {
      try {
        await disableWebPush()
      } catch {
        // Still sign out if push cleanup is temporarily unavailable.
      }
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
        <Link aria-label="Zelo, início" className="brand-lockup" to={homePath}>
          <span className="brand-wordmark">Zelo</span>
          <span className="brand-caption">cuidados da família</span>
        </Link>
        <p className="nav-section-label">Menu</p>
        <nav aria-label="Navegação principal" className="primary-nav">
          {sidebarNavigation.map((item) => (
            <NavigationLink item={item} key={item.to} />
          ))}
          {import.meta.env.DEV && !isPatientOnly && (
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
        <div className="sidebar-account-card">
          {isPatientOnly ? (
            <div className="sidebar-account-profile">
              <span className="sidebar-account-avatar">
                {avatarUrl ? (
                  <img alt="" src={avatarUrl} />
                ) : initials ? (
                  <span aria-hidden="true">{initials}</span>
                ) : (
                  <UserRound aria-hidden="true" size={22} />
                )}
              </span>
              <span className="sidebar-account-copy">
                <span className="sidebar-account-name">{profileName}</span>
                <span className="sidebar-account-email">{email}</span>
              </span>
            </div>
          ) : (
            <Link
              aria-label="Editar perfil"
              className="sidebar-account-profile"
              to="/configuracoes"
            >
              <span className="sidebar-account-avatar">
                {avatarUrl ? (
                  <img alt="" src={avatarUrl} />
                ) : initials ? (
                  <span aria-hidden="true">{initials}</span>
                ) : (
                  <UserRound aria-hidden="true" size={22} />
                )}
              </span>
              <span className="sidebar-account-copy">
                <span className="sidebar-account-name">{profileName}</span>
                <span className="sidebar-account-email">{email}</span>
              </span>
            </Link>
          )}
          <button
            aria-label="Sair da conta"
            className="sidebar-account-logout"
            disabled={isSigningOut}
            onClick={() => void handleSignOut()}
            type="button"
          >
            <LogOut aria-hidden="true" size={16} />
            {isSigningOut ? 'Saindo…' : 'Sair'}
          </button>
        </div>
      </aside>

      <div className="app-frame">
        <header className="app-topbar">
          <div className="topbar-left">
            <Link
              aria-label="Zelo, início"
              className="topbar-brand"
              to={homePath}
            >
              Zelo
            </Link>
            <p className="topbar-copy">Cuidados da família</p>
          </div>
          <div className="topbar-actions">
            {!isPatientOnly && <ReminderBell />}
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

      <nav aria-label="Navegação principal" className="mobile-nav">
        {isPatientOnly ? (
          <div className="mobile-nav-track mobile-nav-track--patient">
            <span
              aria-hidden="true"
              className="mobile-nav-indicator mobile-nav-indicator--patient"
            />
            <NavigationLink iconOnly item={patientPortalNavigationItem} />
            <button
              aria-label="Sair da conta"
              className="mobile-nav-item"
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              type="button"
            >
              <LogOut aria-hidden="true" className="nav-icon" size={19} />
            </button>
          </div>
        ) : (
          <>
            <div className="mobile-nav-track">
              <span
                aria-hidden="true"
                className="mobile-nav-indicator"
                style={{ left: `${(mobileActiveIndex / 6) * 100}%` }}
              />
              {mobileNavigation.map((item) => (
                <NavigationLink
                  iconOnly
                  item={item}
                  key={item.to}
                  onNavigate={() => setShowMoreNavigation(false)}
                  suppressActive={showMoreNavigation}
                />
              ))}
              <button
                aria-expanded={showMoreNavigation}
                aria-label="Mais páginas"
                className={`mobile-nav-item mobile-nav-more-toggle${showMoreNavigation || pageMobileIndex === 4 ? ' mobile-nav-item--active' : ''}`}
                onClick={() => setShowMoreNavigation(!showMoreNavigation)}
                ref={moreNavigationButtonRef}
                type="button"
              >
                <Ellipsis aria-hidden="true" className="nav-icon" size={21} />
              </button>
              <NavLink
                aria-label="Configurações"
                className={({ isActive }) =>
                  `mobile-nav-item mobile-nav-settings${isActive ? ' mobile-nav-item--active' : ''}`
                }
                to={mobileSettingsNavigation.to}
              >
                <span className="mobile-nav-avatar">
                  {avatarUrl ? (
                    <img alt="" src={avatarUrl} />
                  ) : initials ? (
                    <span aria-hidden="true">{initials}</span>
                  ) : (
                    <UserRound aria-hidden="true" size={20} />
                  )}
                </span>
              </NavLink>
            </div>
            {showMoreNavigation && (
              <>
                <button
                  aria-label="Fechar menu Mais"
                  className="mobile-nav-dismiss"
                  onClick={() => setShowMoreNavigation(false)}
                  type="button"
                />
                <div className="mobile-nav-more-menu">
                  {overflowNavigation.map((item) => (
                    <NavigationLink
                      item={item}
                      key={item.to}
                      onNavigate={closeMoreNavigationAndFocusTrigger}
                    />
                  ))}
                  <button
                    className="mobile-nav-more-menu__logout"
                    disabled={isSigningOut}
                    onClick={() => {
                      setShowMoreNavigation(false)
                      void handleSignOut()
                    }}
                    type="button"
                  >
                    <LogOut aria-hidden="true" size={18} />
                    {isSigningOut ? 'Saindo…' : 'Sair'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </nav>
    </div>
  )
}
