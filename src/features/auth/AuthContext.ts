import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export type AuthStatus =
  'loading' | 'authenticated' | 'unauthenticated' | 'unconfigured' | 'error'

export interface AuthContextValue {
  status: AuthStatus
  session: Session | null
  signOut: () => Promise<boolean>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.')
  }
  return context
}
