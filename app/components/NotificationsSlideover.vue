<script setup lang="ts">
import { differenceInCalendarDays, startOfDay } from 'date-fns'

const { isNotificationsSlideoverOpen } = useDashboard()
const { notifications, unread, refresh, status, markAllSeen } =
  useNotifications()

const locale = useLocale()
const { t } = useI18n()
const localePath = useLocalePath()

// What was unread when the panel opened stays marked as new while it's open;
// everything is marked seen as soon as it opens.
const newIds = ref(new Set<string>())
watch(isNotificationsSlideoverOpen, async (open) => {
  if (!open) return
  await refresh()
  newIds.value = new Set(unread.value.map((n) => n.id))
  markAllSeen()
})

const ICONS: Record<AppNotificationKind, string> = {
  'charge-soon': 'i-lucide-calendar-clock',
  'trial-ending': 'i-lucide-hourglass',
  'renewal-soon': 'i-lucide-repeat',
  resuming: 'i-lucide-play',
  'price-change': 'i-lucide-trending-up'
}

function money(cents: number, currency: string): string {
  return formatCurrency(cents, currency, locale.value)
}

/** "today", "tomorrow", "in 5 days", "3 days ago". */
function when(iso: string): string {
  const days = differenceInCalendarDays(
    new Date(`${iso}T00:00:00`),
    startOfDay(new Date())
  )
  if (days === 0) return t('relative.today').toLowerCase()
  if (days === 1) return t('relative.tomorrow').toLowerCase()
  if (days > 1) return t('relative.inDays', days)
  return t('notifications.daysAgo', -days)
}

function text(n: AppNotification): string {
  const date = formatDate(new Date(`${n.date}T00:00:00`), locale.value)
  const amount = money(n.amount, n.currency)
  switch (n.kind) {
    case 'charge-soon':
      return t('notifications.kinds.chargeSoon', {
        service: n.service,
        amount,
        when: when(n.date)
      })
    case 'trial-ending':
      return t(
        n.autoConvert
          ? 'notifications.kinds.trialConverts'
          : 'notifications.kinds.trialEnds',
        { service: n.service, date, amount }
      )
    case 'renewal-soon':
      return t('notifications.kinds.renewalSoon', {
        service: n.service,
        date,
        amount
      })
    case 'resuming':
      return t('notifications.kinds.resuming', { service: n.service, date })
    case 'price-change':
      return t('notifications.kinds.priceChange', {
        service: n.service,
        from: money(n.previousAmount ?? 0, n.currency),
        to: amount,
        date
      })
  }
}

const items = computed(() =>
  (notifications.value ?? []).map((n) => ({
    ...n,
    icon: ICONS[n.kind],
    text: text(n),
    when: when(n.date),
    isNew: newIds.value.has(n.id),
    warn: n.kind === 'trial-ending' && n.autoConvert
  }))
)
</script>

<template>
  <USlideover
    v-model:open="isNotificationsSlideoverOpen"
    :title="$t('notifications.title')"
  >
    <template #body>
      <div
        v-if="status === 'pending' && !items.length"
        class="py-10 text-center text-muted"
      >
        <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
      </div>

      <p v-else-if="!items.length" class="py-10 text-center text-sm text-muted">
        {{ $t('notifications.empty') }}
      </p>

      <ul v-else class="-mx-3 flex flex-col">
        <li v-for="n in items" :key="n.id">
          <NuxtLink
            :to="localePath(`/dashboard/subscriptions/${n.subscriptionId}`)"
            class="flex items-start gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted"
            @click="isNotificationsSlideoverOpen = false"
          >
            <span
              class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg"
              :class="
                n.warn
                  ? 'bg-warning/10 text-warning'
                  : 'bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100'
              "
            >
              <UIcon :name="n.icon" class="size-4" />
            </span>
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="text-sm text-default">{{ n.text }}</span>
              <span class="flex items-center gap-1.5 text-xs text-muted">
                <span
                  v-if="n.isNew"
                  class="size-1.5 rounded-full bg-primary"
                  :aria-label="$t('notifications.new')"
                />
                {{ n.when }}
              </span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </template>
  </USlideover>
</template>
