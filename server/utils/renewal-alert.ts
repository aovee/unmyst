// Daily reminder before upcoming charges, run by the `renewal-alert` Vercel
// schedule (see vercel.json and server/api/cron/renewal-alert.get.ts).
//
// Two kinds of charge get a heads-up, because they're the ones people miss:
// - a free trial that turns paid on its own, TRIAL_LEAD_DAYS before it ends;
// - a long-cycle renewal (yearly, or every 3+ months), RENEWAL_LEAD_DAYS before.
// Weekly and monthly charges are left out: a reminder for each would be noise.
//
// A charge is reminded at most once, even if the schedule fires twice or a run
// overlaps the next: each one is claimed atomically before the email goes out,
// and released again if sending fails so the next run can retry it.
// - trials use `subscriptions.trialEndNotifiedAt`, which exists for this;
// - renewals use a marker row in `rate_limit` keyed by subscription + charge
//   date, so no schema change is needed.

import { differenceInCalendarDays, format, startOfDay } from 'date-fns'
import { and, eq, isNull, ne } from 'drizzle-orm'
import { rateLimits, subscriptions, users } from '@nuxthub/db/schema'
import type { Subscription } from '~~/server/db/schema'

export const TRIAL_LEAD_DAYS = 3
export const RENEWAL_LEAD_DAYS = 7

/** How long a renewal marker is kept; longer than any lead time. */
const MARKER_TTL_MS = 45 * 24 * 60 * 60 * 1000
/** Emails are in English, like the sign-in emails. */
const EMAIL_LOCALE = 'en-GB'

type Due = {
  sub: Subscription
  date: Date
  /** Your share, in cents. */
  amount: number
  kind: 'trial' | 'renewal'
}

export type RenewalAlertResult = {
  /** People who got an email. */
  sent: number
  /** Charges listed across those emails. */
  charges: number
  /** People whose email failed (their charges are retried next run). */
  failed: number
}

/** The charge a subscription needs a reminder for today, if any. */
export function dueForReminder(
  s: Subscription,
  today: Date = startOfDay(new Date())
): Due | null {
  if (!isBillingActive(s, today)) return null

  if (isInTrial(s, today)) {
    // A trial that doesn't convert on its own charges nothing: no reminder.
    if (!s.automaticConversion || s.trialEndNotifiedAt) return null
    const end = trialEndDate(s)!
    const days = differenceInCalendarDays(end, today)
    if (days < 0 || days > TRIAL_LEAD_DAYS) return null
    return { sub: s, date: end, amount: personalAmount(s), kind: 'trial' }
  }

  const longCycle =
    s.cycle === 'yearly' || (s.cycle === 'monthly' && s.intervalCount >= 3)
  if (!longCycle) return null

  const next = computeNextRenewal(
    new Date(s.anchorDate),
    s.cycle,
    s.intervalCount,
    today
  )
  const days = differenceInCalendarDays(next, today)
  if (days < 1 || days > RENEWAL_LEAD_DAYS) return null
  return { sub: s, date: next, amount: personalAmount(s), kind: 'renewal' }
}

function markerKey(due: Due): string {
  return `renewal-alert:${due.sub.id}:${format(due.date, 'yyyy-MM-dd')}`
}

/** Atomically mark a charge as reminded. False if another run already did. */
async function claim(due: Due): Promise<boolean> {
  if (due.kind === 'trial') {
    const rows = await db
      .update(subscriptions)
      .set({ trialEndNotifiedAt: new Date() })
      .where(
        and(
          eq(subscriptions.id, due.sub.id),
          isNull(subscriptions.trialEndNotifiedAt)
        )
      )
      .returning({ id: subscriptions.id })
    return rows.length > 0
  }
  const rows = await db
    .insert(rateLimits)
    .values({
      key: markerKey(due),
      count: 1,
      expiresAt: new Date(Date.now() + MARKER_TTL_MS)
    })
    .onConflictDoNothing()
    .returning({ key: rateLimits.key })
  return rows.length > 0
}

/** Undo a claim after a failed send, so the next run tries again. */
async function release(due: Due): Promise<void> {
  if (due.kind === 'trial') {
    await db
      .update(subscriptions)
      .set({ trialEndNotifiedAt: null })
      .where(eq(subscriptions.id, due.sub.id))
    return
  }
  await db.delete(rateLimits).where(eq(rateLimits.key, markerKey(due)))
}

function reason(due: Due): string {
  if (due.kind === 'trial') return 'Free trial ends, then charged automatically'
  if (due.sub.cycle === 'yearly') return 'Yearly renewal'
  return `Renews every ${due.sub.intervalCount} months`
}

async function renderAlert(dues: Due[], siteUrl: string) {
  const url = `${siteUrl}/dashboard`
  const props = {
    heading:
      dues.length === 1
        ? 'An upcoming charge'
        : `${dues.length} upcoming charges`,
    intro:
      dues.length === 1
        ? 'This subscription will be charged in the next few days.'
        : 'These subscriptions will be charged in the next few days.',
    items: dues.map((d) => ({
      service: d.sub.service,
      date: formatDate(d.date, EMAIL_LOCALE),
      amount: formatCurrency(d.amount, d.sub.currency, EMAIL_LOCALE),
      reason: reason(d)
    })),
    buttonLabel: 'Open Unmyst',
    url,
    host: new URL(siteUrl).host
  }
  const [html, text] = await Promise.all([
    renderEmailComponent('RenewalAlertEmail', props),
    renderEmailComponent('RenewalAlertEmail', props, { plainText: true })
  ])
  return {
    subject:
      dues.length === 1
        ? `${dues[0]!.sub.service} will be charged soon`
        : `${dues.length} subscriptions will be charged soon`,
    html: typeof html === 'string' ? html : html.html,
    text: typeof text === 'string' ? text : text.html
  }
}

async function sendWithResend(
  opts: { resendKey: string; from: string },
  to: string,
  email: { subject: string; html: string; text: string }
) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.resendKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from: opts.from, to, ...email })
  })
  if (!res.ok) {
    throw new Error('Resend error: ' + JSON.stringify(await res.json()))
  }
}

/** Find what needs a reminder today and send one email per person. */
export async function runRenewalAlerts(opts: {
  siteUrl: string
  resendKey: string
  from: string
  today?: Date
}): Promise<RenewalAlertResult> {
  const today = startOfDay(opts.today ?? new Date())

  const rows = await db
    .select({ sub: subscriptions, email: users.email })
    .from(subscriptions)
    .innerJoin(users, eq(subscriptions.userId, users.id))
    .where(ne(subscriptions.status, 'canceled'))

  const byEmail = new Map<string, Due[]>()
  for (const { sub, email } of rows) {
    const due = dueForReminder(sub, today)
    if (due) byEmail.set(email, [...(byEmail.get(email) ?? []), due])
  }

  const result: RenewalAlertResult = { sent: 0, charges: 0, failed: 0 }

  for (const [email, dues] of byEmail) {
    const claimed: Due[] = []
    for (const due of dues) {
      if (await claim(due)) claimed.push(due)
    }
    if (!claimed.length) continue

    claimed.sort((a, b) => a.date.getTime() - b.date.getTime())
    try {
      await sendWithResend(
        opts,
        email,
        await renderAlert(claimed, opts.siteUrl)
      )
      result.sent++
      result.charges += claimed.length
    } catch (err) {
      console.error('renewal alert send failed', err)
      result.failed++
      await Promise.all(claimed.map(release))
    }
  }

  return result
}
