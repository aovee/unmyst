import { addMonths, isBefore, startOfDay, startOfMonth } from 'date-fns'
import type { MaybeRefOrGetter } from 'vue'
import type { Subscription } from '~~/server/db/schema'

export interface ForecastMonth {
  /** First day of the month. */
  month: Date
  /** Real charges that month, your share, in cents. */
  amount: number
  /** Charges per subscription id that month, in cents. */
  bySub: Record<string, number>
}

/**
 * Real charges over the next `months` months (current month first), walking
 * each plan's actual billing dates: yearly plans land in their renewal month,
 * weekly plans count 4 or 5 times, and renewals inside a free trial cost 0.
 * Shared by every chart on the forecast page so they agree.
 */
export function useChargesForecast(
  subscriptions: MaybeRefOrGetter<Subscription[]>,
  months = 12
) {
  const forecast = computed<ForecastMonth[]>(() => {
    const start = startOfMonth(new Date())
    const end = addMonths(start, months) // exclusive
    const buckets: ForecastMonth[] = Array.from({ length: months }, (_, i) => ({
      month: addMonths(start, i),
      amount: 0,
      bySub: {}
    }))

    for (const s of toValue(subscriptions)) {
      if (!isBillingActive(s)) continue
      const base = startOfDay(new Date(s.anchorDate))
      let k = 0
      let date = base
      while (isBefore(date, start)) {
        k += s.intervalCount
        date = addCycles(base, s.cycle, k)
      }
      while (isBefore(date, end)) {
        const idx =
          (date.getFullYear() - start.getFullYear()) * 12 +
          (date.getMonth() - start.getMonth())
        const due = amountDueOn(s, date)
        if (due > 0 && buckets[idx]) {
          buckets[idx].amount += due
          buckets[idx].bySub[s.id] = (buckets[idx].bySub[s.id] ?? 0) + due
        }
        k += s.intervalCount
        date = addCycles(base, s.cycle, k)
      }
    }
    return buckets
  })

  const total = computed(() => forecast.value.reduce((n, m) => n + m.amount, 0))

  return { forecast, total }
}
