import { getSupabaseClient } from '@/lib/supabase'

function decodeBase64Url(value: string) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = `${value.replace(/-/g, '+').replace(/_/g, '/')}${padding}`
  const raw = window.atob(base64)
  const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0))
  return bytes.buffer as ArrayBuffer
}

function getApplicationServerKey() {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!key) throw new Error('PUSH_NOT_CONFIGURED')
  return decodeBase64Url(key)
}

export function supportsWebPush() {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

export async function getCurrentPushSubscription() {
  if (!supportsWebPush()) return null
  const registration = await navigator.serviceWorker.ready
  return registration.pushManager.getSubscription()
}

export async function enableWebPush() {
  if (!supportsWebPush()) throw new Error('PUSH_UNSUPPORTED')
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !isInstalledPwa()) {
    throw new Error('PUSH_REQUIRES_INSTALL')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error(`PUSH_PERMISSION_${permission}`)

  const registration = await navigator.serviceWorker.ready
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: getApplicationServerKey(),
    }))
  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh
  const authSecret = json.keys?.auth
  if (!subscription.endpoint || !p256dh || !authSecret) {
    throw new Error('PUSH_SUBSCRIPTION_INVALID')
  }

  const { error } = await getSupabaseClient().rpc('registrar_inscricao_push', {
    p_endpoint: subscription.endpoint,
    p_p256dh: p256dh,
    p_auth_secret: authSecret,
  })
  if (error) {
    await subscription.unsubscribe()
    throw error
  }
  return subscription
}

export async function disableWebPush() {
  const subscription = await getCurrentPushSubscription()
  if (!subscription) return

  const { error } = await getSupabaseClient().rpc('remover_inscricao_push', {
    p_endpoint: subscription.endpoint,
  })
  await subscription.unsubscribe()
  if (error) throw error
}

export function isInstalledPwa() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}
