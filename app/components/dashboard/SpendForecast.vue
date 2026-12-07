<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscriptions: Subscription[] }>()

const locale = useLocale()
const { t } = useI18n()

// Charts assume a single currency; fall back to the first subscription's.
const currency = computed(() => props.subscriptions[0]?.currency ?? 'EUR')

// Real expected spend per month over the next 12 months (shared with the
// other forecast charts, see useChargesForecast).
const { forecast: months } = useChargesForecast(() => props.subscriptions)
const forecast = computed(() =>
  months.value.map((m) => ({
    label: new Intl.DateTimeFormat(locale.value, { month: 'short' }).format(
      m.month
    ),
    amount: m.amount
  }))
)

const categories = computed<Record<string, BulletLegendItemInterface>>(() => ({
  amount: {
    name: t('dashboard.spendForecast.series'),
    color: 'var(--color-primary-500)'
  }
}))

const axisFormatter = (v: number) =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: currency.value,
    maximumFractionDigits: 0
  }).format(v / 100)

// The x scale is indexed (0..11); map each tick back to its month label.
const monthFormatter = (i: number) => forecast.value[Math.round(i)]?.label ?? ''
</script>

<template>
  <UCard variant="outline">
    <template #header>
      <DashboardSectionHeader
        icon="i-lucide-chart-column"
        :title="$t('dashboard.spendForecast.title')"
        :description="$t('dashboard.spendForecast.description')"
      />
    </template>

    <BarChart
      :data="forecast"
      :height="260"
      x-axis="label"
      :y-axis="['amount']"
      :categories="categories"
      :x-formatter="monthFormatter"
      :y-formatter="axisFormatter"
      :y-num-ticks="4"
      :radius="4"
      hide-legend
      :group-padding="0"
    />
  </UCard>
</template>
