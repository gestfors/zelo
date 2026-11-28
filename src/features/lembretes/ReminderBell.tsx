import { Bell } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useActiveReminders } from './hooks'

export function ReminderBell() {
  const remindersQuery = useActiveReminders()
  const count = remindersQuery.data?.length ?? 0

  return (
    <NavLink
      aria-label={count > 0 ? `Lembretes, ${count} ativos` : 'Lembretes'}
      className="topbar-mobile-link topbar-reminders-link"
      to="/lembretes"
    >
      <Bell aria-hidden="true" size={19} />
      {count > 0 && (
        <span aria-hidden="true" className="reminder-bell-count">
          {count > 99 ? '99+' : count}
        </span>
      )}
      <span className="sr-only">
        {count > 0 ? `${count} lembretes ativos` : 'Abrir lembretes'}
      </span>
    </NavLink>
  )
}
