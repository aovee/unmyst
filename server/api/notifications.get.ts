import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns'
import { eq } from 'drizzle-orm'
import { subscriptionPriceHistory, subscriptions } from '@nuxthub/db/schema'

// Notifications are derived from the user's subscriptions on each request, so
// they're always in step with the data and there's nothing to store or clean
// up. "Read" state lives in the browser (see useNotifications).
//
// What's reported, at most once per plan:
// - charge-soon:   any charge today or tomorrow;
// - trial-ending:  a free trial ending in the next 7 days;
// - renewal-soon:  a yearly (or every 3+ months) renewal in the next 14 days;
// - resuming:      a paused plan that starts billing again in the next 7 days;
// - price-change:  a new price that took effect in the last 30 days.

const TRIAL_DAYS = 7
const RENEWAL_DAYS = 14
const RESUME_DAYS = 7
const PRICE_CHANGE_DAYS = 30

const day = (d: Date) => format(d, 'yyyy-MM-dd')

export default defineEventHandler(async (event): Promise<AppNotification[]> => {
  const { user } = await requireUserSession(event)
  const today = startOfDay(new Date())

  const subs = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, user.id))

  const out: AppNotification[] = []
  const base = (s: (typeof subs)[number]) => ({
    subscriptionId: s.id,
    service: s.service,
    amount: personalAmount(s),
    currency: s.currency
  })

  for (const s of subs) {
    if (s.status === 'canceled') continue

    if (s.status === 'paused') {
      if (!s.resumeAt) continue
      const resume = startOfDay(new Date(s.resumeAt))
      const days = differenceInCalendarDays(resume, today)
      if (days >= 0 && days <= RESUME_DAYS) {
        out.push({
          id: `resuming:${s.id}:${day(resume)}`,
          kind: 'resuming',
          date: day(resume),
          ...base(s)
        })
      }
      continue
    }

    if (isInTrial(s, today)) {
      const end = trialEndDate(s)!
      const days = differenceInCalendarDays(end, today)
      if (days >= 0 && days <= TRIAL_DAYS) {
        out.push({
          id: `trial-ending:${s.id}:${day(end)}`,
          kind: 'trial-ending',
          date: day(end),
          autoConvert: s.automaticConversion,
          ...base(s)
        })
      }
      continue
    }

    const next = computeNextRenewal(
      new Date(s.anchorDate),
      s.cycle,
      s.intervalCount,
      today
    )
    const days = differenceInCalendarDays(next, today)
    if (days <= 1) {
      out.push({
        id: `charge-soon:${s.id}:${day(next)}`,
        kind: 'charge-soon',
        date: day(next),
        ...base(s)
      })
      continue
    }
    const longCycle =
      s.cycle === 'yearly' || (s.cycle === 'monthly' && s.intervalCount >= 3)
    if (longCycle && days <= RENEWAL_DAYS) {
      out.push({
        id: `renewal-soon:${s.id}:${day(next)}`,
        kind: 'renewal-soon',
        date: day(next),
        ...base(s)
      })
    }
  }

  // Price changes: the latest period started recently and replaced another.
  const since = addDays(today, -PRICE_CHANGE_DAYS)
  const history = await db
    .select({
      subscriptionId: subscriptionPriceHistory.subscriptionId,
      amount: subscriptionPriceHistory.amount,
      shareCount: subscriptionPriceHistory.shareCount,
      effectiveFrom: subscriptionPriceHistory.effectiveFrom
    })
    .from(subscriptionPriceHistory)
    .innerJoin(
      subscriptions,
      eq(subscriptionPriceHistory.subscriptionId, subscriptions.id)
    )
    .where(eq(subscriptions.userId, user.id))

  const bySub = new Map<string, typeof history>()
  for (const row of history) {
    bySub.set(row.subscriptionId, [
      ...(bySub.get(row.subscriptionId) ?? []),
      row
    ])
  }
  for (const s of subs) {
    if (s.status === 'canceled') continue
    const periods = (bySub.get(s.id) ?? []).sort(
      (a, b) => +new Date(a.effectiveFrom) - +new Date(b.effectiveFrom)
    )
    const [prev, last] = periods.slice(-2)
    if (!prev || !last) continue
    const from = new Date(last.effectiveFrom)
    if (from < since || from > today) continue
    const before = personalAmount(prev)
    const after = personalAmount(last)
    if (before === after) continue
    out.push({
      id: `price-change:${s.id}:${day(from)}`,
      kind: 'price-change',
      date: day(from),
      previousAmount: before,
      ...base(s),
      amount: after
    })
  }

  // Upcoming events soonest first, then recent price changes newest first.
  return out.sort((a, b) => {
    const pa = a.kind === 'price-change' ? 1 : 0
    const pb = b.kind === 'price-change' ? 1 : 0
    if (pa !== pb) return pa - pb
    return pa ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  })
})
