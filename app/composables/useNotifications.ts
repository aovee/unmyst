import { createSharedComposable, useLocalStorage } from '@vueuse/core'

/**
 * The signed-in user's notifications (computed by /api/notifications) and
 * which ones they've already seen. "Seen" is kept in this browser only: the
 * list is derived from data, so there's nothing to mark on the server.
 */
const _useNotifications = () => {
  const { data, refresh, status } = useFetch<AppNotification[]>(
    '/api/notifications',
    {
      key: 'notifications',
      default: () => [],
      // Read state lives in the browser, so render the badge client-side only.
      server: false,
      lazy: true
    }
  )

  const seen = useLocalStorage<string[]>('unmyst:notifications:seen', [])
  const seenSet = computed(() => new Set(seen.value))

  const unread = computed(() =>
    (data.value ?? []).filter((n) => !seenSet.value.has(n.id))
  )

  /** Mark everything currently listed as seen (keeps the list bounded). */
  function markAllSeen() {
    seen.value = (data.value ?? []).map((n) => n.id)
  }

  return { notifications: data, unread, refresh, status, markAllSeen }
}

export const useNotifications = createSharedComposable(_useNotifications)
