<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

definePageMeta({ layout: 'dashboard' })

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()

const id = computed(() => route.params.id as string)

useHead({ title: () => t('subscription.edit.title') })

const { data, error } = await useFetch<{ subscription: Subscription }>(
  () => `/api/subscriptions/${id.value}`,
  { key: () => `subscription-edit-${id.value}` }
)

const subscription = computed(() => data.value?.subscription ?? null)

// Saved: refresh the shared list, then back to it.
async function onSuccess() {
  await Promise.all([
    refreshNuxtData('subscriptions'),
    refreshNuxtData(`subscription-detail-${id.value}`)
  ])
  await navigateTo(localePath('/dashboard/subscriptions'))
}
</script>

<template>
  <UDashboardPanel id="subscription-edit">
    <template #body>
      <DashboardHeader
        :title="$t('subscription.edit.title')"
        :description="$t('subscription.edit.description')"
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

      <p v-if="error || !subscription" class="text-muted">
        {{ $t('subscription.detail.notFound') }}
      </p>

      <div v-else class="max-w-2xl">
        <!-- Keyed: the form reads the subscription once, at setup. -->
        <SubscriptionForm
          :key="subscription.id"
          :subscription="subscription"
          @success="onSuccess"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
