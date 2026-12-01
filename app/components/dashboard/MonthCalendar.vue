<script setup lang="ts">
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  format
} from 'date-fns'

const props = defineProps<{
  month: Date
  charges: MonthCharge[]
}>()

const locale = useLocale()

// Weekday headers from the locale, Monday first.
const weekdays = computed(() => {
  const monday = startOfWeek(new Date(), { weekStartsOn: 1 })
  const fmt = new Intl.DateTimeFormat(locale.value, { weekday: 'short' })
  return Array.from({ length: 7 }, (_, i) =>
    capitalize(fmt.format(new Date(monday.getTime() + i * 86_400_000)))
  )
})

const cells = computed(() => {
  const start = startOfWeek(startOfMonth(props.month), { weekStartsOn: 1 })
  const end = endOfWeek(endOfMonth(props.month), { weekStartsOn: 1 })
  const byDay = new Map<string, MonthCharge[]>()
  for (const c of props.charges) {
    const key = format(c.date, 'yyyy-MM-dd')
    byDay.set(key, [...(byDay.get(key) ?? []), c])
  }
  const today = new Date()
  return eachDayOfInterval({ start, end }).map((date) => ({
    key: date.toISOString(),
    day: date.getDate(),
    inMonth: isSameMonth(date, props.month),
    isToday: isSameDay(date, today),
    charges: byDay.get(format(date, 'yyyy-MM-dd')) ?? []
  }))
})

function amount(c: MonthCharge): string {
  return formatCurrency(c.amount, c.sub.currency, locale.value)
}
</script>

<template>
  <section
    class="overflow-x-auto rounded-xl border border-default bg-default"
    :aria-label="$t('dashboard.calendar.label')"
  >
    <div class="grid min-w-[38rem] grid-cols-7">
      <div
        v-for="w in weekdays"
        :key="w"
        class="border-b border-default px-3 py-2.5 text-xs font-semibold text-muted"
      >
        {{ w }}
      </div>
      <div
        v-for="(cell, i) in cells"
        :key="cell.key"
        class="flex min-h-23 flex-col gap-1 border-b border-muted p-2"
        :class="[
          (i + 1) % 7 === 0 ? '' : 'border-r',
          cell.inMonth ? '' : 'bg-muted/50'
        ]"
      >
        <span
          v-if="cell.isToday"
          class="grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-inverted"
        >
          {{ cell.day }}
        </span>
        <span
          v-else
          class="text-xs"
          :class="cell.inMonth ? 'text-toned' : 'text-dimmed'"
        >
          {{ cell.day }}
        </span>
        <UTooltip
          v-for="c in cell.charges"
          :key="c.sub.id"
          :text="`${c.sub.service} · ${amount(c)}`"
          :delay-duration="0"
        >
          <span
            class="flex justify-between gap-1 rounded-md px-1.5 py-0.5 text-[11px]"
            :class="
              isInTrial(c.sub)
                ? 'bg-warning/10 text-warning'
                : 'bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100'
            "
          >
            <span class="truncate">{{ c.sub.service }}</span>
            <span class="font-numbers">{{ amount(c) }}</span>
          </span>
        </UTooltip>
      </div>
    </div>
  </section>
</template>
