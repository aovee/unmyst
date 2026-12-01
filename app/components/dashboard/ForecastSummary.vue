<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscriptions: Subscription[] }>()

const locale = useLocale()
const { t } = useI18n()
const currency = computed(() => props.subscriptions[0]?.currency ?? 'EUR')

const { forecast, total } = useChargesForecast(() => props.subscriptions)

function money(cents: number): string {
  return formatCurrency(cents, currency.value, locale.value)
}
function monthName(d: Date): string {
  return capitalize(
    new Intl.DateTimeFormat(locale.value, {
      month: 'long',
      year: 'numeric'
    }).format(d)
  )
}

// Four plain figures over the next 12 months.
const figures = computed(() => {
  const months = forecast.value
  const peak = months.reduce(
    (a, b) => (b.amount > a.amount ? b : a),
    months[0]!
  )
  const low = months.reduce((a, b) => (b.amount < a.amount ? b : a), months[0]!)
  return [
    {
      label: t('forecast.summary.total'),
      value: money(total.value),
      caption: t('forecast.summary.totalCaption'),
      lead: true
    },
    {
      label: t('forecast.summary.average'),
      value: money(Math.round(total.value / months.length)),
      caption: t('forecast.summary.averageCaption')
    },
    {
      label: t('forecast.summary.peak'),
      value: money(peak.amount),
      caption: monthName(peak.month)
    },
    {
      label: t('forecast.summary.low'),
      value: money(low.amount),
      caption: monthName(low.month)
    }
  ]
})
</script>

<template>
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
    <div
      v-for="f in figures"
      :key="f.label"
      class="flex min-w-0 flex-col rounded-xl border border-default bg-default px-4 py-3.5"
    >
      <span class="text-[13px] text-muted">{{ f.label }}</span>
      <span
        class="font-numbers text-xl sm:text-2xl"
        :class="f.lead ? 'text-primary' : 'text-highlighted'"
      >
        {{ f.value }}
      </span>
      <span class="truncate text-xs text-muted">{{ f.caption }}</span>
    </div>
  </div>
</template>
