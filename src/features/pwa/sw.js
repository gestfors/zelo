import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})

self.addEventListener('push', (event) => {
  let notification = null
  try {
    notification = event.data?.json()?.notification ?? null
  } catch {
    notification = null
  }

  const title =
    typeof notification?.title === 'string' && notification.title.trim()
      ? notification.title
      : 'Zelo'
  const body =
    typeof notification?.body === 'string' && notification.body.trim()
      ? notification.body
      : 'Voc\u00ea tem um lembrete no Zelo.'

  let targetUrl = self.registration.scope
  try {
    const target = new URL(notification?.navigate ?? '', self.registration.scope)
    const scope = new URL(self.registration.scope)
    if (target.origin === scope.origin && target.href.startsWith(scope.href)) {
      targetUrl = target.href
    }
  } catch {
    // Keep the notification focused on this app if the payload URL is invalid.
  }

  const iconUrl =
    typeof notification?.icon === 'string'
      ? notification.icon
      : new URL('icons/zelo-192.png', self.registration.scope).href
  const badgeUrl =
    typeof notification?.badge === 'string'
      ? notification.badge
      : new URL('icons/zelo-192.png', self.registration.scope).href

  // Declarative Web Push also provides a visible fallback if this worker
  // cannot run in time on browsers that support the format.
  const options = {
    body,
    icon: iconUrl,
    badge: badgeUrl,
    data: { url: targetUrl },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data?.url ?? self.registration.scope

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ('focus' in client) {
            void client.navigate(targetUrl)
            return client.focus()
          }
        }
        return self.clients.openWindow(targetUrl)
      }),
  )
})
