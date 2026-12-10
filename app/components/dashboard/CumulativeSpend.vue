<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscriptions: Subscription[] }>()

const locale = useLocale()
const { t } = useI18n()
const currency = computed(() => props.subscriptions[0]?.currency ?? 'EUR')

const { forecast, total } = useChargesForecast(() => props.subscriptions)

// Running total of real charges, month after month.
const points = computed(() => {
  let running = 0
  return forecast.value.map((m) => {
    running += m.amount
    return {
      label: new Intl.DateTimeFormat(locale.value, { month: 'short' }).format(
        m.month
      ),
      amount: running
    }
  })
})

const categories = computed<Record<string, BulletLegendItemInterface>>(() => ({
  amount: {
    name: t('forecast.cumulative.series'),
    color: 'var(--color-primary-500)'
  }
}))

const axisFormatter = (v: number) =>
  new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: currency.value,
    maximumFractionDigits: 0
  }).format(v / 100)
const monthFormatter = (i: number) => points.value[Math.round(i)]?.label ?? ''
</script>

<template>
  <UCard variant="outline">
    <template #header>
      <DashboardSectionHeader
        icon="i-lucide-chart-spline"
        :title="$t('forecast.cumulative.title')"
      >
        <template #description>
          <span class="text-sm text-muted">
            {{
              $t('forecast.cumulative.description', {
                amount: formatCurrency(total, currency, locale)
              })
            }}
          </span>
        </template>
      </DashboardSectionHeader>
    </template>
    <AreaChart
      :data="points"
      :height="240"
      :categories="categories"
      :x-formatter="monthFormatter"
      :y-formatter="axisFormatter"
      :x-num-ticks="6"
      :y-num-ticks="4"
      :curve-type="CurveType.MonotoneX"
      hide-legend
    />
  </UCard>
</template>
