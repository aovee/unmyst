<script setup lang="ts">
definePageMeta({ layout: 'dashboard' })

const { t } = useI18n()
useHead({ title: () => t('nav.forecast') })

const { subscriptions: subs } = await useSubscriptions()

// Forecasts only count what is still billing.
const activeSubs = computed(() => subs.value.filter((s) => isBillingActive(s)))
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-col gap-1">
      <h1 class="font-title text-2xl font-bold text-highlighted">
        {{ $t('nav.forecast') }}
      </h1>
      <p class="text-muted">{{ $t('forecast.intro') }}</p>
    </div>

    <template v-if="activeSubs.length">
      <DashboardForecastSummary :subscriptions="activeSubs" />
      <DashboardSpendForecast :subscriptions="activeSubs" />

      <div class="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <DashboardCumulativeSpend :subscriptions="activeSubs" />
        <DashboardCycleSplit :subscriptions="activeSubs" />
      </div>

      <DashboardYearBySubscription :subscriptions="activeSubs" />
      <DashboardSubscriptionCreep :subscriptions="activeSubs" />
    </template>
    <div
      v-else
      class="rounded-xl border border-dashed border-default py-16 text-center text-muted"
    >
      {{ $t('forecast.empty') }}
    </div>
  </div>
</template>
