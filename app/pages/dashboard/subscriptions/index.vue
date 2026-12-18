<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import type { Subscription } from '~~/server/db/schema'

definePageMeta({ layout: 'dashboard' })

const { subscriptions: subs, refresh } = await useSubscriptions()

const locale = useLocale()
const { t } = useI18n()

useHead({ title: () => t('subscriptions.title') })

const currency = computed(() => subs.value[0]?.currency ?? 'EUR')
const perMonth = computed(() =>
  subs.value
    .filter((s) => isBillingActive(s))
    .reduce(
      (n, s) => n + monthlyAmount(personalAmount(s), s.cycle, s.intervalCount),
      0
    )
)

// Search (debounced) + two plain selects.
const searchTerm = ref('')
const query = ref('')
const loading = ref(false)
const applyQuery = useDebounceFn((value: string) => {
  query.value = value.trim().toLowerCase()
  loading.value = false
}, 300)
function onSearch(value: string | number) {
  loading.value = true
  applyQuery(String(value))
}

const cycle = ref<'all' | 'weekly' | 'monthly' | 'yearly'>('all')
const cycleItems = computed(() => [
  { label: t('filters.all'), value: 'all' },
  { label: t('cycle.monthly'), value: 'monthly' },
  { label: t('cycle.yearly'), value: 'yearly' },
  { label: t('cycle.weekly'), value: 'weekly' }
])
const status = ref<'all' | 'active' | 'paused' | 'canceled'>('all')
const statusItems = computed(() => [
  { label: t('filters.all'), value: 'all' },
  { label: t('subscription.status.active'), value: 'active' },
  { label: t('subscription.status.paused'), value: 'paused' },
  { label: t('subscription.status.canceled'), value: 'canceled' }
])

const filtered = computed(() =>
  subs.value.filter((s) => {
    if (cycle.value !== 'all' && s.cycle !== cycle.value) return false
    if (status.value !== 'all' && s.status !== status.value) return false
    if (!query.value) return true
    return [s.service, s.description, s.category]
      .filter(Boolean)
      .some((f) => f!.toLowerCase().includes(query.value))
  })
)

const pauseOpen = ref(false)
const pauseSub = ref<Subscription | null>(null)
async function onPause(id: string) {
  pauseSub.value = subs.value.find((s: Subscription) => s.id === id) ?? null
  pauseOpen.value = true
}

const cancelOpen = ref(false)
const cancelSub = ref<Subscription | null>(null)
async function onCancel(id: string) {
  cancelSub.value = subs.value.find((s: Subscription) => s.id === id) ?? null
  cancelOpen.value = true
}

const deleteOpen = ref(false)
const deleteSub = ref<Subscription | null>(null)
async function onDelete(id: string) {
  deleteSub.value = subs.value.find((s: Subscription) => s.id === id) ?? null
  deleteOpen.value = true
}

const router = useRouter()
function closePanel() {
  router.replace({ query: {} })
}
async function onDeleted() {
  await refresh()
  closePanel()
}
</script>

<template>
  <UDashboardPanel id="subscriptions-list">
    <template #body>
      <DashboardHeader
        content-align="center"
        :title="$t('subscriptions.title')"
        :subtitle="
          $t('subscriptions.summary', {
            count: subs.length,
            amount: formatCurrency(perMonth, currency, locale)
          })
        "
      >
        <template #right>
          <UButton
            icon="i-lucide-plus"
            variant="outline"
            size="lg"
            color="primary"
            class="rounded-full lg:hidden"
            to="/dashboard/subscriptions/new"
          />
          <UButton
            variant="outline"
            icon="i-lucide-plus"
            color="primary"
            :label="$t('subscription.add.button')"
            class="hidden lg:inline-flex"
            to="/dashboard/subscriptions/new"
          />
        </template>
      </DashboardHeader>

      <div class="flex flex-col lg:flex-row items-start lg:items-center gap-3">
        <UInput
          v-model="searchTerm"
          :loading="loading"
          type="search"
          icon="i-lucide-search"
          :placeholder="$t('subscriptions.search')"
          class="min-w-100"
          @update:model-value="onSearch"
          variant="outline"
          size="sm"
        />

        <div class="flex items-center gap-2">
          <span class="text-muted text-sm mr-2">
            {{ $t('subscriptions.table.cycle') }}
          </span>
          <URadioGroup
            v-model="cycle"
            :items="cycleItems"
            indicator="hidden"
            size="xs"
            variant="table"
            orientation="horizontal"
            :ui="{
              item: 'py-1'
            }"
          />
        </div>

        <div class="flex items-center gap-2">
          <span class="text-muted text-sm mr-2">
            {{ $t('subscriptions.filterStatus') }}
          </span>
          <URadioGroup
            v-model="status"
            :items="statusItems"
            indicator="hidden"
            size="xs"
            variant="table"
            orientation="horizontal"
            :ui="{
              item: 'py-1'
            }"
          />
        </div>
      </div>

      <SubscriptionTable
        :subscriptions="filtered"
        @pause="onPause"
        @cancel="onCancel"
        @changed="refresh"
        @delete="onDelete"
      >
        <template #expanded="{ subscription, close }">
          <SubscriptionDetail
            :id="subscription.id"
            :key="subscription.id"
            closable
            @close="close"
            @changed="refresh"
            @deleted="onDeleted()"
          />
        </template>
      </SubscriptionTable>

      <LogoAttribution />

      <SubscriptionPauseDialog
        v-if="pauseSub"
        v-model:open="pauseOpen"
        :subscription="pauseSub"
        @saved="refresh"
      />

      <SubscriptionCancelDialog
        v-if="cancelSub"
        v-model:open="cancelOpen"
        :subscription="cancelSub"
        @saved="refresh"
      />

      <SubscriptionDeleteDialog
        v-if="deleteSub"
        v-model:open="deleteOpen"
        :subscription="deleteSub"
        @deleted="refresh"
      />
    </template>
  </UDashboardPanel>
</template>
