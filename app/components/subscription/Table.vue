<script setup lang="ts">
import { h, resolveComponent } from 'vue'
import type { Subscription } from '~~/server/db/schema'
import type { DropdownMenuItem, TableColumn, TableRow } from '@nuxt/ui'
import type { TableMeta, Row } from '@tanstack/table-core'

const props = defineProps<{
  subscriptions: Subscription[]
}>()

const emit = defineEmits<{
  (e: 'pause', id: string): void
  (e: 'changed'): void
  (e: 'cancel', id: string): void
  (e: 'delete', id: string): void
}>()

const openId = ref<string | null>(null)
const expanded = computed(() => (openId.value ? { [openId.value]: true } : {}))

function close() {
  openId.value = null
}

const UButton = resolveComponent('UButton')
const UAvatar = resolveComponent('UAvatar')
const UBadge = resolveComponent('UBadge')
const UDropdownMenu = resolveComponent('UDropdownMenu')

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

function status(s: Subscription): {
  text: string
  class: string
  color: string
} {
  if (s.status === 'paused') {
    return {
      text: s.resumeAt
        ? t('subscription.status.pausedUntil', {
            date: formatDate(new Date(s.resumeAt), locale.value)
          })
        : t('subscription.status.paused'),
      class: 'text-muted',
      color: 'warning'
    }
  }
  if (s.status === 'canceled') {
    return {
      text: s.canceledAt
        ? t('subscription.status.canceledOn', {
            date: formatDate(new Date(s.canceledAt), locale.value)
          })
        : t('subscription.status.canceled'),
      class: 'text-muted',
      color: 'error'
    }
  }
  if (isInTrial(s)) {
    const left = trialDaysLeft(s) ?? 0
    return {
      text:
        left === 0
          ? t('subscription.trial.endsToday')
          : t('subscription.trial.daysLeft', left),
      class: s.automaticConversion ? 'text-warning' : 'text-toned',
      color: s.automaticConversion ? 'warning' : 'success'
    }
  }
  return {
    text: t('subscription.status.active'),
    class: 'text-toned',
    color: 'success'
  }
}

interface SubscriptionRow {
  row: Row<Subscription>
}

const columns: TableColumn<Subscription>[] = [
  {
    accessorKey: 'service',
    header: $t('subscription.table.service'),
    cell: ({ row }: SubscriptionRow) => {
      return h(
        'div',
        {
          class: [
            row.original.status === 'canceled' ? 'line-through opacity-60' : '',
            'flex items-end gap-1 py-1 text-default'
          ]
        },
        () => {
          return [
            h(UAvatar, {
              src: logoUrl(row.original.service) ?? undefined,
              text: row.original.service.trim().charAt(0).toUpperCase() || '?',
              alt: row.original.service,
              size: 'xs',
              class: 'shrink-0 rounded-md bg-muted mr-1'
            }),
            row.original.service,
            h(
              'span',
              { class: 'text-muted text-xs' },
              row.original.description ? ` (${row.original.description})` : ''
            )
          ]
        }
      )
    }
  },
  {
    accessorKey: 'category',
    header: $t('subscriptions.table.category'),
    cell: ({ row }: SubscriptionRow) => {
      return h('span', { class: 'text-toned' }, row.original.category ?? '—')
    }
  },
  {
    accessorKey: 'amount',
    header: $t('subscriptions.table.amount'),
    cell: ({ row }: SubscriptionRow) => {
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
    cell: ({ row }: SubscriptionRow) => {
      return h('span', { class: 'text-toned' }, cycleLabel(row.original))
    }
  },
  {
    accessorKey: 'perMonth',
    header: $t('subscription.table.perMonth'),
    cell: ({ row }: SubscriptionRow) => {
      const isLevelled = levelled(row.original) > 0

      return h(
        'span',
        { class: `text-right font-numbers ${isLevelled ? 'text-muted' : ''}` },
        isLevelled ? money(levelled(row.original), row.original) : '—'
      )
    },
    meta: {
      class: {
        th: 'min-w-30'
      }
    }
  },
  {
    accessorKey: 'renews',
    header: $t('subscription.table.renews'),
    cell: ({ row }: SubscriptionRow) => nextLabel(row.original)
  },
  {
    accessorKey: 'status',
    header: $t('subscriptions.filterStatus'),
    cell: ({ row }: SubscriptionRow) => {
      const s = status(row.original)

      return h(UBadge, {
        color: s.color,
        label: s.text,
        variant: 'outline'
      })
    }
  },
  {
    id: 'actions',
    meta: {
      class: {
        td: 'text-right'
      }
    },
    cell: ({ row }: SubscriptionRow) => {
      return h(
        UDropdownMenu,
        {
          content: {
            align: 'end'
          },
          items: getRowItems(row),
          'aria-label': 'Actions dropdown'
        },
        () =>
          h(UButton, {
            icon: 'i-lucide-ellipsis-vertical',
            color: 'neutral',
            variant: 'ghost',
            'aria-label': 'Actions dropdown'
          })
      )
    }
  }
]

const localePath = useLocalePath()

const { resume, reactivate } = useSubscriptionLifecycle()
async function onPause(id: string) {
  emit('pause', id)
}
async function onResume(id: string) {
  await resume(id)
  emit('changed')
}
async function onReactivate(id: string) {
  await reactivate(id)
  emit('changed')
}
async function onCancel(id: string) {
  emit('cancel', id)
}
async function onDelete(id: string) {
  emit('delete', id)
}

function getRowItems(row: Row<Subscription>) {
  const status = row.original.status
  const ui = {
    item: 'items-center text-xs',
    itemLabel: 'text-sm',
    itemLeadingIcon: 'size-4'
  }

  const items: DropdownMenuItem[] = [
    {
      ui,
      label: $t('common.edit'),
      icon: 'i-lucide-pencil',
      to: localePath(`/dashboard/subscriptions/${row.original.id}`)
    },
    {
      ui,
      label:
        status === 'active'
          ? $t('subscription.pause.action')
          : status === 'paused'
            ? $t('subscription.resume.action')
            : $t('subscription.reactivate.action'),
      icon:
        status === 'active'
          ? 'i-lucide-pause'
          : status === 'paused'
            ? 'i-lucide-play'
            : 'i-lucide-rotate-ccw',
      color: status === 'canceled' ? 'primary' : 'neutral',
      onSelect: () => {
        if (status === 'active') {
          onPause(row.original.id)
        } else if (status === 'paused') {
          onResume(row.original.id)
        } else {
          onReactivate(row.original.id)
        }
      }
    }
  ]

  if (status !== 'canceled') {
    items.push({
      ui,
      color: 'warning',
      label: $t('common.cancel'),
      icon: 'i-lucide-x',
      onSelect: () => {
        onCancel(row.original.id)
      }
    })
  }

  items.push({
    ui,
    color: 'error',
    label: $t('common.delete'),
    icon: 'i-lucide-trash-2',
    onSelect: () => {
      onDelete(row.original.id)
    }
  })

  return items
}

const meta: TableMeta<Subscription> = {
  class: {
    tr: (row: Row<Subscription>) => {
      if (row.original.id === openId.value) {
        return 'bg-elevated'
      }
      if (row.original.status === 'canceled') {
        return 'bg-error/10'
      }
      if (row.original.status === 'paused') {
        return 'bg-warning/10'
      }
      return ''
    }
  }
}

function onSelect(_e: Event, row: TableRow<Subscription>) {
  openId.value = row.original.id === openId.value ? null : row.original.id
}
</script>

<template>
  <UTable
    sticky
    :data="subscriptions"
    :columns="columns"
    :meta="meta"
    :expanded="expanded"
    :get-row-id="(s: Subscription) => s.id"
    class="flex-1"
    :ui="{
      tr: 'hover:cursor-pointer data-[expanded=true]:bg-primary-500/20',
      separator: 'bg-primary-500',
      th: 'py-1',
      td: 'px-4 py-1'
    }"
    @select="onSelect"
  >
    <template #expanded="{ row }">
      <slot name="expanded" :subscription="row.original" :close="close" />
    </template>
  </UTable>
</template>
