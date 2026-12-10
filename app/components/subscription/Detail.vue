<script setup lang="ts">
import { startOfDay } from 'date-fns'
import type { Subscription, PriceHistory } from '~~/server/db/schema'

// Rendered in the table's expanded row, which already shows the service,
// logo and status: no identity header here.
const props = defineProps<{ id: string; closable?: boolean }>()
const emit = defineEmits<{ changed: []; deleted: []; close: [] }>()

const locale = useLocale()
const { t } = useI18n()
const toast = useToast()
const localePath = useLocalePath()

const { data, refresh, error, status } = await useFetch<{
  subscription: Subscription
  history: PriceHistory[]
}>(() => `/api/subscriptions/${props.id}`, {
  key: () => `subscription-detail-${props.id}`
})

const sub = computed(() => data.value?.subscription ?? null)
const history = computed(() => data.value?.history ?? [])

function money(cents: number): string {
  return formatCurrency(cents, sub.value?.currency ?? 'EUR', locale.value)
}

// The next three real charges, walked from the anchor date so month-end
// anchors don't drift. Renewals inside a free trial cost nothing: skipped.
const upcoming = computed(() => {
  const s = sub.value
  if (!s || !isBillingActive(s)) return []
  const today = startOfDay(new Date())
  const base = startOfDay(new Date(s.anchorDate))
  const out: { date: Date; amount: number; first: boolean }[] = []
  let k = 0
  let guard = 0
  while (out.length < 3 && guard++ < 1000) {
    const d = addCycles(base, s.cycle, k)
    k += s.intervalCount
    if (d < today) continue
    const amount = amountDueOn(s, d)
    if (amount > 0) {
      out.push({ date: d, amount, first: out.length === 0 && isInTrial(s) })
    }
  }
  return out
})

// Label/value rows, in the order people ask about them.
const rows = computed(() => {
  const s = sub.value
  if (!s) return []
  const unit = s.cycle.replace('ly', '') as 'week' | 'month' | 'year'
  const out = [
    {
      label: t('subscriptions.table.amount'),
      value: `${money(s.amount)} / ${t(`cycle.unit.${unit}`, 1)}`,
      mono: true
    },
    {
      label: t('subscription.detail.perYear'),
      value: money(annualAmount(personalAmount(s), s.cycle, s.intervalCount)),
      mono: true
    },
    {
      label: t('subscription.detail.next'),
      value: upcoming.value[0]
        ? formatDate(upcoming.value[0].date, locale.value)
        : '—'
    },
    {
      label: t('subscription.detail.shared'),
      value: isShared(s)
        ? t('subscription.detail.sharedYes', {
            n: s.shareCount,
            amount: money(personalAmount(s))
          })
        : t('subscription.detail.sharedNo')
    }
  ]
  if (history.value[0]) {
    out.push({
      label: t('subscription.detail.totalPaidSince', {
        date: formatDate(history.value[0].effectiveFrom, locale.value)
      }),
      value: money(totalPersonal.value),
      mono: true
    })
  }
  return out
})

// Newest price first; the open period is the current one.
const prices = computed(() =>
  [...history.value].reverse().map((row) => ({
    id: row.id,
    amount: formatCurrency(row.amount, row.currency, locale.value),
    current: !row.effectiveTo,
    range: row.effectiveTo
      ? `${formatDate(row.effectiveFrom, locale.value)} – ${formatDate(row.effectiveTo, locale.value)}`
      : t('subscription.detail.since', {
          date: formatDate(row.effectiveFrom, locale.value)
        })
  }))
)

const totalPersonal = computed(() =>
  sub.value
    ? totalPaidToDate(
        history.value,
        {
          anchorDate: sub.value.anchorDate,
          trialDurationDays: sub.value.trialDurationDays,
          intervalCount: sub.value.intervalCount
        },
        { personal: true }
      )
    : 0
)

// Lifecycle / delete wiring (editing has its own page).
const pauseOpen = ref(false)
const cancelOpen = ref(false)
const deleteOpen = ref(false)
const deleting = ref(false)
const { resume, reactivate } = useSubscriptionLifecycle()

async function afterChange() {
  await refresh()
  emit('changed')
}

async function confirmDelete() {
  if (!sub.value) return
  deleting.value = true
  try {
    await $fetch(`/api/subscriptions/${sub.value.id}`, { method: 'DELETE' })
    toast.add({ title: t('subscription.delete.success'), color: 'success' })
    deleteOpen.value = false
    emit('deleted')
  } catch {
    toast.add({ title: t('subscription.delete.error'), color: 'error' })
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div v-if="error" class="py-8 text-center whitespace-normal text-muted">
    {{ $t('subscription.detail.notFound') }}
  </div>

  <div
    v-else-if="!sub && status === 'pending'"
    class="py-8 text-center text-muted"
  >
    <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
  </div>

  <div
    v-else-if="sub"
    class="flex cursor-auto flex-col gap-6 px-2 pt-3 pb-5 whitespace-normal text-default"
  >
    <!-- Actions -->
    <!-- <div class="flex flex-wrap items-center justify-end gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-pencil"
          :label="$t('common.edit')"
          :to="localePath(`/dashboard/subscriptions/${sub.id}`)"
        />
        <UButton
          v-if="sub.status === 'active'"
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-pause"
          :label="$t('subscription.pause.action')"
          @click="pauseOpen = true"
        />
        <UButton
          v-else-if="sub.status === 'paused'"
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-play"
          :label="$t('subscription.resume.action')"
          @click="onResume"
        />
        <UButton
          v-else
          color="neutral"
          variant="outline"
          size="sm"
          icon="i-lucide-rotate-ccw"
          :label="$t('subscription.reactivate.action')"
          @click="onReactivate"
        />
        <UButton
          v-if="sub.status !== 'canceled'"
          color="error"
          variant="outline"
          size="sm"
          icon="i-lucide-circle-x"
          :label="$t('subscription.cancel.action')"
          @click="cancelOpen = true"
        />
        <UButton
          color="error"
          variant="ghost"
          size="sm"
          icon="i-lucide-trash-2"
          :label="$t('common.delete')"
          @click="deleteOpen = true"
        />
        <UButton
          v-if="closable"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          square
          :aria-label="$t('subscription.detail.close')"
          @click="emit('close')"
        />
      </div>
    </div> -->

    <!-- Body: one column on phones, side by side as room allows -->
    <div class="grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
      <section class="flex flex-col">
        <h3 class="mb-1 text-xs font-medium uppercase tracking-wide text-muted">
          {{ $t('subscription.detail.overview') }}
        </h3>
        <dl class="flex flex-col text-sm">
          <div
            v-for="row in rows"
            :key="row.label"
            class="flex justify-between gap-4 border-t border-muted py-2"
          >
            <dt class="text-muted">{{ row.label }}</dt>
            <dd class="text-right" :class="row.mono ? 'font-numbers' : ''">
              {{ row.value }}
            </dd>
          </div>
        </dl>
      </section>

      <section class="flex flex-col">
        <h3 class="mb-1 text-xs font-medium uppercase tracking-wide text-muted">
          {{ $t('subscription.history.title') }}
        </h3>
        <ol v-if="prices.length > 1" class="flex flex-col text-sm">
          <li
            v-for="p in prices"
            :key="p.id"
            class="flex justify-between gap-3 border-t border-muted py-2"
            :class="p.current ? 'font-medium text-highlighted' : 'text-toned'"
          >
            <span class="flex items-center gap-2">
              <span
                class="size-1.5 shrink-0 rounded-full"
                :class="p.current ? 'bg-primary' : 'bg-accented'"
              />
              {{ p.range }}
            </span>
            <span class="font-numbers">{{ p.amount }}</span>
          </li>
        </ol>
        <p v-else class="border-t border-muted py-2 text-sm text-muted">
          {{ $t('subscription.detail.noPriceChange') }}
        </p>
      </section>

      <section v-if="upcoming.length" class="flex flex-col">
        <h3 class="mb-1 text-xs font-medium uppercase tracking-wide text-muted">
          {{ $t('subscription.detail.upcoming') }}
        </h3>
        <div
          v-for="u in upcoming"
          :key="u.date.toISOString()"
          class="flex justify-between gap-3 border-t border-muted py-2 text-sm"
        >
          <span>
            {{ formatDate(u.date, locale) }}
            <span v-if="u.first" class="text-warning">
              · {{ $t('dashboard.upcomingRenewals.firstCharge') }}
            </span>
          </span>
          <span class="font-numbers">{{ money(u.amount) }}</span>
        </div>
      </section>
    </div>

    <SubscriptionPauseDialog
      v-model:open="pauseOpen"
      :subscription="sub"
      @saved="afterChange"
    />
    <SubscriptionCancelDialog
      v-model:open="cancelOpen"
      :subscription="sub"
      @saved="afterChange"
    />
    <UModal
      v-model:open="deleteOpen"
      :title="$t('subscription.delete.title')"
      :description="$t('subscription.delete.description')"
    >
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            @click="deleteOpen = false"
          >
            {{ $t('common.cancel') }}
          </UButton>
          <UButton color="error" :loading="deleting" @click="confirmDelete">
            {{ $t('common.delete') }}
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
