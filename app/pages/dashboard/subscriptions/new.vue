<script setup lang="ts">
definePageMeta({ layout: 'dashboard' })

const { t } = useI18n()
const localePath = useLocalePath()

useHead({ title: () => t('nav.newSub') })

// Created: refresh the shared list, then back to it.
async function onSuccess() {
  await refreshNuxtData('subscriptions')
  await navigateTo(localePath('/dashboard/subscriptions'))
}
</script>

<template>
  <UDashboardPanel id="subscription-new">
    <template #body>
      <DashboardHeader
        :title="$t('subscription.add.title')"
        :description="$t('subscription.add.description')"
      >
        <template #right>
          <UButton
            variant="outline"
            icon="i-lucide-chevron-left"
            color="neutral"
            :label="$t('common.cancel')"
            :to="localePath('/dashboard/subscriptions')"
          />
        </template>
      </DashboardHeader>

      <div class="max-w-2xl">
        <SubscriptionForm @success="onSuccess" />
      </div>
    </template>
  </UDashboardPanel>
</template>
