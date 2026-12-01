<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscriptions: Subscription[] }>()

const locale = useLocale()
const { logoUrl } = useServiceLogo()
const localePath = useLocalePath()

const { forecast } = useChargesForecast(() => props.subscriptions)

// What each plan will really cost over the next 12 months, largest first.
const rows = computed(() => {
  const totals = new Map<string, number>()
  for (const m of forecast.value) {
    for (const [id, amount] of Object.entries(m.bySub)) {
      totals.set(id, (totals.get(id) ?? 0) + amount)
    }
  }
  const max = Math.max(1, ...totals.values())
  return props.subscriptions
    .filter((s) => totals.get(s.id))
    .map((s) => ({
      sub: s,
      amount: totals.get(s.id)!,
      width: `${Math.max(2, (totals.get(s.id)! / max) * 100)}%`
    }))
    .sort((a, b) => b.amount - a.amount)
})
</script>

<template>
  <UCard variant="outline">
    <template #header>
      <DashboardSectionHeader
        icon="i-lucide-list-ordered"
        :title="$t('forecast.bySubscription.title')"
        :description="$t('forecast.bySubscription.description')"
      />
    </template>
    <ul v-if="rows.length" class="flex flex-col gap-2.5">
      <li
        v-for="r in rows"
        :key="r.sub.id"
        class="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm"
      >
        <NuxtLink
          :to="localePath(`/dashboard/subscriptions/${r.sub.id}`)"
          class="flex min-w-0 items-center gap-2 hover:text-primary"
        >
          <UAvatar
            :src="logoUrl(r.sub.service) ?? undefined"
            :text="r.sub.service.trim().charAt(0).toUpperCase() || '?'"
            :alt="r.sub.service"
            size="2xs"
            class="shrink-0 rounded bg-muted"
          />
          <span class="truncate">{{ r.sub.service }}</span>
        </NuxtLink>
        <span class="h-2 overflow-hidden rounded-full bg-muted">
          <span
            class="block h-full rounded-full bg-primary"
            :style="{ width: r.width }"
          />
        </span>
        <span class="font-numbers">
          {{ formatCurrency(r.amount, r.sub.currency, locale) }}
        </span>
      </li>
    </ul>
    <p v-else class="py-6 text-center text-sm text-muted">
      {{ $t('forecast.empty') }}
    </p>
  </UCard>
</template>
