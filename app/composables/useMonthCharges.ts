import {
  startOfMonth,
  endOfMonth,
  startOfDay,
  isBefore,
  isAfter
} from 'date-fns'
import type { MaybeRefOrGetter } from 'vue'
import type { Subscription } from '~~/server/db/schema'

export interface MonthCharge {
  sub: Subscription
  date: Date
  /** Your share charged on `date`, in cents. */
  amount: number
}

/**
 * Every real charge that lands in a calendar month (your share), the current
 * month by default.
 * Walks each plan's cycle from its anchor date and
 * skips renewals inside a free trial since they cost nothing.
 */
export function useMonthCharges(
  subscriptions: MaybeRefOrGetter<Subscription[]>,
  month: MaybeRefOrGetter<Date> = () => new Date()
) {
  const charges = computed<MonthCharge[]>(() => {
    const monthStart = startOfMonth(toValue(month))
    const monthEnd = endOfMonth(monthStart)
    const out: MonthCharge[] = []

    for (const s of toValue(subscriptions)) {
      // Paused and canceled plans bill nothing from now on.
      if (!isBillingActive(s)) continue
      const base = startOfDay(new Date(s.anchorDate))
      let k = 0
      let d = base
      while (isBefore(d, monthStart)) {
        k += s.intervalCount
        d = addCycles(base, s.cycle, k)
      }
      while (!isAfter(d, monthEnd)) {
        const due = amountDueOn(s, d)
        if (due > 0) out.push({ sub: s, date: d, amount: due })
        k += s.intervalCount
        d = addCycles(base, s.cycle, k)
      }
    }
    return out.sort((a, b) => a.date.getTime() - b.date.getTime())
  })

  const total = computed(() => charges.value.reduce((n, c) => n + c.amount, 0))

  return { charges, total }
}
