<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{
  subscriptions: Subscription[]
  selectedId?: string | null
}>()
const emit = defineEmits<{ select: [id: string] }>()

const locale = useLocale()
const { t } = useI18n()
const { logoUrl } = useServiceLogo()

function money(cents: number, s: Subscription): string {
  return formatCurrency(cents, s.currency, locale.value)
}

function levelled(s: Subscription): number {
  return isBillingActive(s)
    ? monthlyAmount(personalAmount(s), s.cycle, s.intervalCount)
    : 0
}

function cycleLabel(s: Subscription): string {
  const base = t(`cycle.${s.cycle}`)
  return isShared(s)
    ? `${base}, ${t('subscriptions.table.sharedBy', { n: s.shareCount })}`
    : base
}

function nextLabel(s: Subscription): string {
  if (!isBillingActive(s)) return '—'
  const date = isInTrial(s)
    ? trialEndDate(s)!
    : computeNextRenewal(new Date(s.anchorDate), s.cycle, s.intervalCount)
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short'
  }).format(date)
}

// Plain status wording; warning colour only when money is about to move.
function status(s: Subscription): { text: string; class: string } {
  if (s.status === 'paused') {
    return {
      text: s.resumeAt
        ? t('subscription.status.pausedUntil', {
            date: formatDate(new Date(s.resumeAt), locale.value)
          })
        : t('subscription.status.paused'),
      class: 'text-muted'
    }
  }
  if (s.status === 'canceled') {
    return {
      text: s.canceledAt
        ? t('subscription.status.canceledOn', {
            date: formatDate(new Date(s.canceledAt), locale.value)
          })
        : t('subscription.status.canceled'),
      class: 'text-muted'
    }
  }
  if (isInTrial(s)) {
    const left = trialDaysLeft(s) ?? 0
    return {
      text:
        left === 0
          ? t('subscription.trial.endsToday')
          : t('subscription.trial.daysLeft', left),
      class: s.automaticConversion ? 'text-warning' : 'text-toned'
    }
  }
  return { text: t('subscription.status.active'), class: 'text-toned' }
}

const total = computed(() =>
  props.subscriptions.reduce((n, s) => n + levelled(s), 0)
)
const currency = computed(() => props.subscriptions[0]?.currency ?? 'EUR')
</script>

<template>
  <div class="overflow-x-auto rounded-xl border border-default bg-default">
    <table class="w-full min-w-[46rem] border-collapse text-sm">
      <thead>
        <tr class="bg-muted/60 text-left text-xs text-muted">
          <th class="px-3.5 py-2.5 font-semibold">
            {{ $t('subscription.table.service') }}
          </th>
          <th class="px-3.5 py-2.5 font-semibold">
            {{ $t('subscriptions.table.category') }}
          </th>
          <th class="px-3.5 py-2.5 text-right font-semibold">
            {{ $t('subscriptions.table.amount') }}
          </th>
          <th class="px-3.5 py-2.5 font-semibold">
            {{ $t('subscriptions.table.cycle') }}
          </th>
          <th class="px-3.5 py-2.5 text-right font-semibold">
            {{ $t('subscription.table.perMonth') }}
          </th>
          <th class="px-3.5 py-2.5 font-semibold">
            {{ $t('subscription.table.renews') }}
          </th>
          <th class="px-3.5 py-2.5 font-semibold">
            {{ $t('subscriptions.filterStatus') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="s in subscriptions"
          :key="s.id"
          class="cursor-pointer border-t border-default transition-colors"
          :class="
            s.id === selectedId
              ? 'bg-primary-50 dark:bg-primary-900'
              : 'hover:bg-muted/50'
          "
          @click="emit('select', s.id)"
        >
          <td class="px-3.5 py-2.5">
            <!-- The real control for keyboards; the row click is a shortcut. -->
            <button
              type="button"
              class="flex cursor-pointer items-center gap-2.5 text-left font-medium text-highlighted focus-visible:outline-2 focus-visible:outline-primary"
              :class="{ 'line-through opacity-60': s.status === 'canceled' }"
              @click.stop="emit('select', s.id)"
            >
              <UAvatar
                :src="logoUrl(s.service) ?? undefined"
                :text="s.service.trim().charAt(0).toUpperCase() || '?'"
                :alt="s.service"
                size="xs"
                class="shrink-0 rounded-md bg-muted"
              />
              {{ s.service }}
            </button>
          </td>
          <td class="px-3.5 py-2.5 text-toned">{{ s.category ?? '—' }}</td>
          <td class="px-3.5 py-2.5 text-right font-numbers">
            {{ money(s.amount, s) }}
          </td>
          <td class="px-3.5 py-2.5 text-toned">{{ cycleLabel(s) }}</td>
          <td
            class="px-3.5 py-2.5 text-right font-numbers"
            :class="levelled(s) ? '' : 'text-muted'"
          >
            {{ levelled(s) ? money(levelled(s), s) : '—' }}
          </td>
          <td class="px-3.5 py-2.5">{{ nextLabel(s) }}</td>
          <td class="px-3.5 py-2.5" :class="status(s).class">
            {{ status(s).text }}
          </td>
        </tr>
        <tr v-if="!subscriptions.length">
          <td colspan="7" class="px-3.5 py-10 text-center text-muted">
            {{ $t('subscription.table.empty') }}
          </td>
        </tr>
      </tbody>
      <tfoot v-if="subscriptions.length">
        <tr class="border-t border-accented font-semibold">
          <td class="px-3.5 py-2.5" colspan="4">
            {{ $t('subscriptions.table.total') }}
          </td>
          <td class="px-3.5 py-2.5 text-right font-numbers text-primary">
            {{ formatCurrency(total, currency, locale) }}
          </td>
          <td colspan="2" />
        </tr>
      </tfoot>
    </table>
  </div>
</template>
