import { formatLocalTime } from '@/lib/dates'
import type { Reminder } from './model'

const STORAGE_KEY = 'zelo:notification-dedupe:v1'
const MAX_STORED_FINGERPRINTS = 200

export type BrowserNotificationPermission =
  'default' | 'granted' | 'denied' | 'unsupported'

export interface NotificationDispatchOptions {
  permission: BrowserNotificationPermission
  storage: Pick<Storage, 'getItem' | 'setItem'> | null
  createNotification: (reminder: Reminder, tag: string) => void
  fingerprint?: (reminder: Reminder) => Promise<string>
}

function getNotificationFingerprint(reminder: Reminder) {
  const value = `${reminder.kind}:${reminder.eventId}:${reminder.window}:${reminder.eventAt}`
  if (!globalThis.crypto?.subtle) {
    return Promise.reject(new Error('Criptografia indisponível.'))
  }

  return globalThis.crypto.subtle
    .digest('SHA-256', new TextEncoder().encode(value))
    .then((digest) =>
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join(''),
    )
}

export function getGenericNotificationBody(reminder: Reminder) {
  if (reminder.window === '24h') {
    return `Você tem um compromisso de saúde em breve, às ${formatLocalTime(reminder.eventAt)}.`
  }

  return 'Você tem um compromisso de saúde nos próximos 7 dias.'
}

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }

  return window.Notification.permission
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }

  if (window.Notification.permission !== 'default') {
    return window.Notification.permission
  }

  return window.Notification.requestPermission()
}

export function createReminderNotificationDispatcher() {
  const memoryFingerprints = new Set<string>()

  return async function dispatchReminderNotifications(
    reminders: Reminder[],
    options: NotificationDispatchOptions,
  ) {
    if (options.permission !== 'granted') {
      return { sent: 0, persistenceAvailable: true, failed: 0 }
    }

    const fingerprint = options.fingerprint ?? getNotificationFingerprint
    let storedFingerprints: string[] = []
    let persistenceAvailable = options.storage !== null

    if (options.storage) {
      try {
        const stored = options.storage.getItem(STORAGE_KEY)
        const parsed: unknown = stored ? JSON.parse(stored) : []
        storedFingerprints =
          Array.isArray(parsed) &&
          parsed.every((value): value is string => typeof value === 'string')
            ? parsed.slice(-MAX_STORED_FINGERPRINTS)
            : []
      } catch {
        persistenceAvailable = false
      }
    }

    let sent = 0
    let failed = 0
    for (const reminder of reminders) {
      let tag: string
      try {
        tag = await fingerprint(reminder)
      } catch {
        failed += 1
        continue
      }

      if (memoryFingerprints.has(tag) || storedFingerprints.includes(tag)) {
        continue
      }

      memoryFingerprints.add(tag)
      storedFingerprints.push(tag)
      storedFingerprints = storedFingerprints.slice(-MAX_STORED_FINGERPRINTS)

      if (options.storage && persistenceAvailable) {
        try {
          options.storage.setItem(
            STORAGE_KEY,
            JSON.stringify(storedFingerprints),
          )
        } catch {
          persistenceAvailable = false
        }
      }

      try {
        options.createNotification(reminder, tag)
        sent += 1
      } catch {
        failed += 1
        memoryFingerprints.delete(tag)
        storedFingerprints = storedFingerprints.filter((value) => value !== tag)
        if (options.storage && persistenceAvailable) {
          try {
            options.storage.setItem(
              STORAGE_KEY,
              JSON.stringify(storedFingerprints),
            )
          } catch {
            persistenceAvailable = false
          }
        }
      }
    }

    return { sent, persistenceAvailable, failed }
  }
}
