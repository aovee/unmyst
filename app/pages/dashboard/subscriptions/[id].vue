<script setup lang="ts">
definePageMeta({ layout: 'dashboard' })

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const localePath = useLocalePath()

const id = computed(() => route.params.id as string)

useHead({ title: () => t('subscription.detail.title') })

// Changes here also refresh the shared list behind every other view.
function onChanged() {
  refreshNuxtData('subscriptions')
}

async function onDeleted() {
  await refreshNuxtData('subscriptions')
  router.push(localePath('/dashboard/subscriptions'))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <UButton
      :to="localePath('/dashboard/subscriptions')"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      class="self-start"
      :label="$t('subscription.detail.back')"
    />
    <UCard variant="outline" :ui="{ body: 'p-6 sm:p-8' }">
      <SubscriptionDetail
        :id="id"
        :key="id"
        @changed="onChanged"
        @deleted="onDeleted"
      />
    </UCard>
  </div>
</template>
