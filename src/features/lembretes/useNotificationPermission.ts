import { useCallback, useEffect, useState } from 'react'
import {
  getBrowserNotificationPermission,
  type BrowserNotificationPermission,
} from './notifications'

export function useNotificationPermission() {
  const [permission, setPermission] = useState<BrowserNotificationPermission>(
    getBrowserNotificationPermission,
  )

  const refreshPermission = useCallback(() => {
    setPermission(getBrowserNotificationPermission())
  }, [])

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshPermission()
    }

    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)

    return () => {
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [refreshPermission])

  return { permission, refreshPermission }
}
