import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createReminderNotificationDispatcher,
  getBrowserNotificationPermission,
  getGenericNotificationBody,
  requestBrowserNotificationPermission,
} from './notifications'
import type { Reminder } from './model'

const reminder: Reminder = {
  key: 'consulta:consultation-1:24h',
  eventId: 'consultation-1',
  kind: 'consulta',
  window: '24h',
  eventAt: '2026-12-10T13:00:00.000Z',
  patientId: 'patient-private-id',
  title: 'Dra. Exemplo',
  subtitle: 'Especialidade privada',
  preparation: null,
}

function createStorage() {
  const values = new Map<string, string>()
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value)
    }),
    values,
  }
}

describe('browser notifications', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('keeps notification copy generic and includes only the time', () => {
    const body = getGenericNotificationBody(reminder)
    expect(body).toMatch(/compromisso de saúde/)
    expect(body).not.toContain(reminder.title)
    expect(body).not.toContain(reminder.patientId)
    expect(body).not.toContain(reminder.subtitle)
  })

  it('requests browser permission only when the explicit request helper is called', async () => {
    const requestPermission = vi
      .fn()
      .mockResolvedValue('granted' as NotificationPermission)
    vi.stubGlobal('window', {
      Notification: {
        permission: 'default',
        requestPermission,
      },
    })

    expect(getBrowserNotificationPermission()).toBe('default')
    expect(requestPermission).not.toHaveBeenCalled()
    await requestBrowserNotificationPermission()
    expect(requestPermission).toHaveBeenCalledTimes(1)
  })

  it('does not send while permission is missing or denied', async () => {
    const dispatch = createReminderNotificationDispatcher()
    const createNotification = vi.fn()

    await dispatch([reminder], {
      permission: 'default',
      storage: createStorage(),
      createNotification,
    })
    await dispatch([reminder], {
      permission: 'denied',
      storage: createStorage(),
      createNotification,
    })

    expect(createNotification).not.toHaveBeenCalled()
  })

  it('persists opaque fingerprints and sends each event window only once', async () => {
    const dispatch = createReminderNotificationDispatcher()
    const storage = createStorage()
    const createNotification = vi.fn()
    const fingerprint = vi.fn().mockResolvedValue('opaque-fingerprint')
    const options = {
      permission: 'granted' as const,
      storage,
      createNotification,
      fingerprint,
    }

    await dispatch([reminder], options)
    await dispatch([reminder], options)

    expect(createNotification).toHaveBeenCalledTimes(1)
    const stored = [...storage.values.values()].join('')
    expect(stored).toContain('opaque-fingerprint')
    expect(stored).not.toContain(reminder.eventId)
    expect(stored).not.toContain(reminder.title)
  })

  it('deduplicates in memory when persistent browser storage is unavailable', async () => {
    const dispatch = createReminderNotificationDispatcher()
    const createNotification = vi.fn()
    const fingerprint = vi.fn().mockResolvedValue('opaque-fingerprint')
    const options = {
      permission: 'granted' as const,
      storage: null,
      createNotification,
      fingerprint,
    }

    const first = await dispatch([reminder], options)
    const second = await dispatch([reminder], options)

    expect(first.persistenceAvailable).toBe(false)
    expect(second.persistenceAvailable).toBe(false)
    expect(createNotification).toHaveBeenCalledTimes(1)
  })
})
