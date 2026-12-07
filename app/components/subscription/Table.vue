<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { Subscription } from '~~/server/db/schema'
import type { TableColumn, TableRow } from '@nuxt/ui'

const props = defineProps<{
  subscriptions: Subscription[]
  selectedId?: string | null
}>()
const emit = defineEmits<{ select: [id: string] }>()

const UButton = resolveComponent('UButton')
const UAvatar = resolveComponent('UAvatar')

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

const columns: TableColumn<Subscription>[] = [
  {
    accessorKey: 'service',
    header: $t('subscription.table.service'),
    cell: ({ row }) => {
      return h(
        UButton,
        {
          variant: 'ghost',
          color: 'neutral',
          class:
            row.original.status === 'canceled' ? 'line-through opacity-60' : '',
          onClick: () => emit('select', row.original.id)
        },
        () => {
          return [
            h(UAvatar, {
              src: logoUrl(row.original.service) ?? undefined,
              text: row.original.service.trim().charAt(0).toUpperCase() || '?',
              alt: row.original.service,
              size: 'xs',
              class: 'shrink-0 rounded-md bg-muted'
            }),
            row.original.service
          ]
        }
      )
    }
  },
  {
    accessorKey: 'category',
    header: $t('subscriptions.table.category'),
    cell: ({ row }) => {
      return h('span', { class: 'text-toned' }, row.original.category ?? '—')
    }
  },
  {
    accessorKey: 'amount',
    header: $t('subscriptions.table.amount'),
    cell: ({ row }) => {
      return h(
        'span',
        { class: 'font-numbers text-right' },
        money(row.original.amount, row.original)
      )
    }
  },
  {
    accessorKey: 'cycle',
    header: $t('subscriptions.table.cycle'),
    cell: ({ row }) => {
      return h('span', { class: 'text-toned' }, cycleLabel(row.original))
    }
  },
  {
    accessorKey: 'perMonth',
    header: $t('subscription.table.perMonth'),
    cell: ({ row }) => {
      const isLevelled = levelled(row.original) > 0

      return h(
        'span',
        { class: `text-right font-numbers ${isLevelled ? 'text-muted' : ''}` },
        isLevelled ? money(levelled(row.original), row.original) : '—'
      )
    },
    footer: ({ column }) => {
      if (props.subscriptions.length === 0) return ''

      const total = column
        .getFacetedRowModel()
        .rows.reduce(
          (acc: number, row: TableRow<Subscription>) =>
            acc + levelled(row.original),
          0
        )

      return `Total: ${money(total, props.subscriptions[0]!)}`
    }
  },
  {
    accessorKey: 'renews',
    header: $t('subscription.table.renews'),
    cell: ({ row }) => nextLabel(row.original)
  },
  {
    accessorKey: 'status',
    header: $t('subscriptions.filterStatus'),
    cell: ({ row }) => {
      const s = status(row.original)

      return h('span', { class: s.class }, s.text)
    }
  }
]
</script>

<template>
  <UTable sticky :data="subscriptions" :columns="columns" class="flex-1" />
</template>
