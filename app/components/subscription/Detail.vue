<script setup lang="ts">
import { startOfDay } from 'date-fns'
import type { Subscription, PriceHistory } from '~~/server/db/schema'

const props = defineProps<{ id: string; closable?: boolean }>()
const emit = defineEmits<{ changed: []; deleted: []; close: [] }>()

const locale = useLocale()
const { t } = useI18n()
const toast = useToast()
const { logoUrl } = useServiceLogo()

const { data, refresh, error, status } = await useFetch<{
  subscription: Subscription
  history: PriceHistory[]
}>(() => `/api/subscriptions/${props.id}`, {
  key: () => `subscription-detail-${props.id}`
})

const sub = computed(() => data.value?.subscription ?? null)
const history = computed(() => data.value?.history ?? [])

const initials = computed(
  () => sub.value?.service.trim().charAt(0).toUpperCase() || '?'
)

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

// Edit / lifecycle / delete wiring.
const editOpen = ref(false)
const pauseOpen = ref(false)
const cancelOpen = ref(false)
const deleteOpen = ref(false)
const deleting = ref(false)
const { resume, reactivate } = useSubscriptionLifecycle()

async function afterChange() {
  await refresh()
  emit('changed')
}
async function onResume() {
  if (sub.value && (await resume(sub.value.id))) afterChange()
}
async function onReactivate() {
  if (sub.value && (await reactivate(sub.value.id))) afterChange()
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
  <div v-if="error" class="py-12 text-center text-muted">
    {{ $t('subscription.detail.notFound') }}
  </div>

  <div
    v-else-if="!sub && status === 'pending'"
    class="py-12 text-center text-muted"
  >
    <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
  </div>

  <div v-else-if="sub" class="flex flex-col gap-5">
    <!-- Identity -->
    <div class="flex items-start justify-between gap-3">
      <div class="flex min-w-0 items-center gap-3">
        <UAvatar
          :src="logoUrl(sub.service) ?? undefined"
          :text="initials"
          :alt="sub.service"
          size="lg"
          class="shrink-0 rounded-lg bg-muted font-bold"
        />
        <div class="min-w-0">
          <h2
            class="truncate font-title text-xl font-bold text-highlighted"
            :class="{ 'line-through': sub.status === 'canceled' }"
          >
            {{ sub.service }}
          </h2>
          <p class="truncate text-[13px] text-muted">
            {{
              [sub.description, sub.category].filter(Boolean).join(' · ') ||
              $t(`cycle.${sub.cycle}`)
            }}
          </p>
        </div>
      </div>
      <UButton
        v-if="closable"
        icon="i-lucide-x"
        color="neutral"
        variant="outline"
        size="sm"
        square
        :aria-label="$t('subscription.detail.close')"
        @click="emit('close')"
      />
    </div>

    <SubscriptionStatusBadge :sub="sub" />

    <!-- Facts -->
    <dl class="flex flex-col text-sm">
      <div
        v-for="row in rows"
        :key="row.label"
        class="flex justify-between gap-4 border-t border-muted py-2.5"
      >
        <dt class="text-muted">{{ row.label }}</dt>
        <dd class="text-right" :class="row.mono ? 'font-numbers' : ''">
          {{ row.value }}
        </dd>
      </div>
    </dl>

    <!-- Price history, newest first -->
    <section class="flex flex-col gap-2">
      <h3 class="text-sm font-semibold text-highlighted">
        {{ $t('subscription.history.title') }}
      </h3>
      <ol v-if="prices.length > 1" class="flex flex-col gap-1.5">
        <li
          v-for="p in prices"
          :key="p.id"
          class="flex justify-between gap-3 rounded-lg px-3 py-2 text-sm"
          :class="
            p.current
              ? 'bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100'
              : 'bg-muted/60'
          "
        >
          <span>{{ p.range }}</span>
          <span class="font-numbers">{{ p.amount }}</span>
        </li>
      </ol>
      <p v-else class="text-sm text-muted">
        {{ $t('subscription.detail.noPriceChange') }}
      </p>
    </section>

    <!-- Upcoming charges -->
    <section v-if="upcoming.length" class="flex flex-col">
      <h3 class="mb-1 text-sm font-semibold text-highlighted">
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

    <!-- Actions -->
    <div class="flex flex-wrap gap-2">
      <UButton
        color="neutral"
        variant="outline"
        :label="$t('common.edit')"
        @click="editOpen = true"
      />
      <UButton
        v-if="sub.status === 'active'"
        color="neutral"
        variant="outline"
        :label="$t('subscription.pause.action')"
        @click="pauseOpen = true"
      />
      <UButton
        v-else-if="sub.status === 'paused'"
        color="neutral"
        variant="outline"
        :label="$t('subscription.resume.action')"
        @click="onResume"
      />
      <UButton
        v-else
        color="neutral"
        variant="outline"
        :label="$t('subscription.reactivate.action')"
        @click="onReactivate"
      />
      <UButton
        v-if="sub.status !== 'canceled'"
        color="error"
        variant="outline"
        :label="$t('subscription.cancel.action')"
        @click="cancelOpen = true"
      />
      <UButton
        color="error"
        variant="ghost"
        :label="$t('common.delete')"
        @click="deleteOpen = true"
      />
    </div>

    <SubscriptionEditDialog
      v-model:open="editOpen"
      :subscription="sub"
      @saved="afterChange"
    />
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
