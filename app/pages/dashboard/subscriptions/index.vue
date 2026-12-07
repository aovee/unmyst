<script setup lang="ts">
import { useDebounceFn, useMediaQuery } from '@vueuse/core'

definePageMeta({ layout: 'dashboard' })

const { subscriptions: subs, refresh } = await useSubscriptions()

const locale = useLocale()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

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

// The side panel follows `?id=` on wide screens; phones open the detail page.
const wide = useMediaQuery('(min-width: 1024px)')
const selectedId = computed(() => {
  const q = route.query.id
  const id = Array.isArray(q) ? q[0] : q
  return id && subs.value.some((s) => s.id === id) ? id : null
})

function onSelect(id: string) {
  if (wide.value) router.replace({ query: { ...route.query, id } })
  else router.push(localePath(`/dashboard/subscriptions/${id}`))
}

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
    <!-- <template #header>
      <UDashboardNavbar
        :title="$t('subscriptions.title')"
        :ui="{
          right: 'gap-3',
          title: 'font-title text-xl'
        }"
      >
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>

        <template #trailing>
          <span class="text-muted text-sm mt-1">
            •
            {{
              $t('subscriptions.summary', {
                count: subs.length,
                amount: formatCurrency(perMonth, currency, locale)
              })
            }}
          </span>
        </template>

        <template #right>
          <SubscriptionAddDialog @saved="refresh" />
        </template>
      </UDashboardNavbar>

      <UDashboardToolbar :ui="{ left: 'gap-3', right: 'gap-3' }">
        <template #left>
          <UInput
            v-model="searchTerm"
            :loading="loading"
            type="search"
            icon="i-lucide-search"
            :placeholder="$t('subscriptions.search')"
            class="min-w-100 flex-1"
            @update:model-value="onSearch"
            variant="subtle"
          />
          <UFormField
            :label="$t('subscriptions.table.cycle')"
            orientation="horizontal"
          >
            <USelect
              v-model="cycle"
              :items="cycleItems"
              class="w-40"
              variant="subtle"
            />
          </UFormField>
          <UFormField
            :label="$t('subscriptions.filterStatus')"
            orientation="horizontal"
          >
            <USelect
              v-model="status"
              :items="statusItems"
              class="w-40"
              variant="subtle"
            />
          </UFormField>
        </template>
      </UDashboardToolbar>
    </template> -->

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
          <SubscriptionAddDialog @saved="refresh">
            <UButton
              icon="i-lucide-plus"
              variant="outline"
              class="rounded-full lg:hidden"
              size="lg"
            />
            <UButton
              icon="i-lucide-plus"
              :label="$t('subscription.add.button.large')"
              class="hidden lg:inline-flex"
            />
          </SubscriptionAddDialog>
        </template>
      </DashboardHeader>

      <SubscriptionTable
        :subscriptions="filtered"
        :selected-id="selectedId"
        @select="onSelect"
      />

      <LogoAttribution />
    </template>

    <!-- Detail side panel (wide screens) -->
    <!-- <aside
          v-if="selectedId"
          class="sticky top-6 hidden w-[24rem] shrink-0 rounded-xl border border-default bg-default p-6 lg:block"
          :aria-label="$t('subscription.detail.title')"
        >
          <SubscriptionDetail
            :id="selectedId"
            :key="selectedId"
            closable
            @close="closePanel"
            @changed="refresh"
            @deleted="onDeleted"
          />
        </aside> -->
  </UDashboardPanel>
</template>
