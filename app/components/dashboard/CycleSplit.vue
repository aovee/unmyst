<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscriptions: Subscription[] }>()

const locale = useLocale()
const { t } = useI18n()
const currency = computed(() => props.subscriptions[0]?.currency ?? 'EUR')

// The year's cost split by how often plans bill. Darker = billed more often.
const TONES: Record<string, string> = {
  weekly: 'bg-primary-700',
  monthly: 'bg-primary-500',
  yearly: 'bg-primary-300'
}

const rows = computed(() => {
  const totals: Record<string, { amount: number; count: number }> = {}
  for (const s of props.subscriptions) {
    const cur = (totals[s.cycle] ??= { amount: 0, count: 0 })
    cur.amount += annualAmount(personalAmount(s), s.cycle, s.intervalCount)
    cur.count++
  }
  const sum = Object.values(totals).reduce((n, r) => n + r.amount, 0)
  return (['weekly', 'monthly', 'yearly'] as const)
    .filter((c) => totals[c])
    .map((c) => ({
      cycle: c,
      label: t(`cycle.${c}`),
      amount: totals[c]!.amount,
      count: totals[c]!.count,
      share: sum ? totals[c]!.amount / sum : 0,
      tone: TONES[c]
    }))
})
</script>

<template>
  <UCard variant="outline">
    <template #header>
      <DashboardSectionHeader
        icon="i-lucide-repeat"
        :title="$t('forecast.cycles.title')"
        :description="$t('forecast.cycles.description')"
      />
    </template>
    <div v-if="rows.length" class="flex flex-col gap-5">
      <div class="flex h-4 gap-0.5 overflow-hidden rounded-full">
        <span
          v-for="r in rows"
          :key="r.cycle"
          :class="r.tone"
          :style="{ flex: `${r.amount} 1 0` }"
          :title="`${r.label} · ${Math.round(r.share * 100)} %`"
        />
      </div>
      <ul class="flex flex-col gap-2.5 text-sm">
        <li v-for="r in rows" :key="r.cycle" class="flex items-center gap-2.5">
          <span class="size-2.5 shrink-0 rounded-full" :class="r.tone" />
          <span>{{ r.label }}</span>
          <span class="text-muted">
            · {{ $t('forecast.cycles.plans', r.count) }}
          </span>
          <span class="ml-auto font-numbers">
            {{ formatCurrency(r.amount, currency, locale) }}
          </span>
          <span class="w-11 text-right text-muted">
            {{ Math.round(r.share * 100) }} %
          </span>
        </li>
      </ul>
    </div>
    <p v-else class="py-6 text-center text-sm text-muted">
      {{ $t('forecast.empty') }}
    </p>
  </UCard>
</template>
