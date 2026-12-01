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
    <h1 class="font-title text-2xl font-bold text-highlighted">
      {{ $t('nav.forecast') }}
    </h1>
    <DashboardSpendForecast :subscriptions="activeSubs" />
    <DashboardSubscriptionCreep :subscriptions="activeSubs" />
  </div>
</template>
