import {
  sqliteTable,
  customType,
  primaryKey,
  uniqueIndex,
  text,
  integer
} from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'

// SQLite (Turso / libsql) has no native enum, uuid, boolean or date types:
// - enums are text columns restricted by `enum` (the Turso tables also CHECK them);
// - ids are text, filled with a random UUID by the app;
// - booleans are integers in `boolean` mode (0/1);
// - dates are text, in the exact formats the data was moved over with from
//   Postgres, so existing rows read back unchanged:
//     date-only   'YYYY-MM-DD'                  (anchor, pause, cancel, price periods)
//     timestamps  'YYYY-MM-DD HH:MM:SS.fff' UTC  (created/updated, expiries…)
//   Both read and write as `Date` in the app, and sort chronologically as text,
//   which plain SQL comparisons rely on (see server/utils/rate-limit.ts).

/** Date → 'YYYY-MM-DD HH:MM:SS.fff' (UTC), the stored timestamp format. */
export function toSqlTimestamp(d: Date): string {
  return d.toISOString().replace('T', ' ').replace('Z', '')
}

/** Stored timestamp → Date. Accepts 0–6 fraction digits and a bare date. */
function fromSqlTimestamp(value: string): Date {
  const [day, time = '00:00:00'] = value.trim().split(/[ T]/)
  const [hms, frac = ''] = time.replace(/Z|[+-]\d\d(:?\d\d)?$/, '').split('.')
  return new Date(`${day}T${hms}.${frac.padEnd(3, '0').slice(0, 3)}Z`)
}

const timestamp = customType<{ data: Date; driverData: string }>({
  dataType: () => 'text',
  toDriver: (value) => toSqlTimestamp(value),
  fromDriver: (value) => fromSqlTimestamp(value)
})

// Date-only values are UTC midnight in the app (`new Date('YYYY-MM-DD')`).
const date = customType<{ data: Date; driverData: string }>({
  dataType: () => 'text',
  toDriver: (value) => value.toISOString().slice(0, 10),
  fromDriver: (value) => new Date(`${value.slice(0, 10)}T00:00:00.000Z`)
})

const uuid = (name: string) => text(name).$defaultFn(() => crypto.randomUUID())
const createdAt = (name: string) =>
  timestamp(name)
    .notNull()
    .$defaultFn(() => new Date())

export const CYCLES = ['weekly', 'monthly', 'yearly'] as const

// Lifecycle of a tracked subscription. `active` bills normally; `paused` is a
// reversible break (excluded from current spend and renewals); `canceled` is
// terminal — kept for history, with its open price-history period closed at
// `canceledAt` so "total paid" stops counting there.
export const SUBSCRIPTION_STATUSES = ['active', 'paused', 'canceled'] as const

export const PRICE_HISTORY_SOURCES = ['manual', 'import', 'correction'] as const

export const subscriptions = sqliteTable('subscriptions', {
  id: uuid('id').primaryKey(),
  service: text('service').notNull(),
  description: text('description'),
  amount: integer('amount').notNull(), // in cents (integer)
  currency: text('currency').notNull().default('EUR'),
  cycle: text('cycle', { enum: CYCLES }).notNull(),
  intervalCount: integer('interval_count').notNull().default(1),
  // Number of people the cost is split equally between (including the owner).
  // 1 = not shared. The user's own share is `amount / shareCount`.
  shareCount: integer('share_count').notNull().default(1),
  anchorDate: date('anchor_date').notNull(), // 1st billing date, source of truth
  // Free-trial tracking. `trialDurationDays` null = no trial; the trial end date
  // is derived (`anchorDate + trialDurationDays`), never stored, so it can't drift
  // when the anchor is edited. `automaticConversion` = a payment method is attached
  // and the trial will convert on its own. `trialEndNotifiedAt` dedupes the
  // (deferred) "trial ending" alert so it can't fire twice.
  trialDurationDays: integer('trial_duration_days'),
  automaticConversion: integer('automatic_conversion', { mode: 'boolean' })
    .notNull()
    .default(false),
  trialEndNotifiedAt: timestamp('trial_end_notified_at'),
  // Optional yearly price for this plan (in cents), for the "switch to annual"
  // suggestion on long-running monthly plans. Null = unknown; the suggestion
  // then falls back to an estimated discount. Stored pre-split, like `amount`.
  annualPrice: integer('annual_price'),
  // When the user dismissed the annual-plan suggestion, and the monthly `amount`
  // at that moment. The suggestion re-surfaces only if the price later changes,
  // so a dismissal for a decision already made stays dismissed.
  suggestionDismissedAt: timestamp('suggestion_dismissed_at'),
  suggestionDismissedAmount: integer('suggestion_dismissed_amount'),
  // Lifecycle. `pausedAt` marks when a pause began; `resumeAt` is an optional
  // planned resume date (null = paused indefinitely) — a resume date that has
  // passed makes the subscription bill again on its own. `canceledAt` is the
  // day it ended and mirrors the closed open price-history period.
  status: text('status', { enum: SUBSCRIPTION_STATUSES })
    .notNull()
    .default('active'),
  pausedAt: date('paused_at'),
  resumeAt: date('resume_at'),
  canceledAt: date('canceled_at'),
  category: text('category'),
  url: text('url'),
  notes: text('notes'),
  createdAt: createdAt('created_at'),
  updatedAt: createdAt('updated_at'),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' })
})

export type Subscription = typeof subscriptions.$inferSelect
export type NewSubscription = typeof subscriptions.$inferInsert

// Temporal price history: one row per period a subscription held a given price.
// `subscriptions.amount/currency/cycle/shareCount` stay the denormalised current
// values (mirrored by the open row) so existing reads are untouched; this table
// records what changed and when. Periods are half-open [effectiveFrom, effectiveTo);
// the single open period has effectiveTo = null. `shareCount` is versioned here so
// historical "your share" totals stay correct across split changes.
export const subscriptionPriceHistory = sqliteTable(
  'subscription_price_history',
  {
    id: uuid('id').primaryKey(),
    subscriptionId: text('subscription_id')
      .notNull()
      .references(() => subscriptions.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(), // in cents
    currency: text('currency').notNull().default('EUR'),
    cycle: text('cycle', { enum: CYCLES }).notNull(),
    shareCount: integer('share_count').notNull().default(1),
    effectiveFrom: date('effective_from').notNull(),
    effectiveTo: date('effective_to'), // null = current period
    source: text('source', { enum: PRICE_HISTORY_SOURCES })
      .notNull()
      .default('manual'),
    createdAt: createdAt('created_at')
  },
  (t) => [
    // Enforce the "exactly one open period per subscription" invariant in the DB.
    uniqueIndex('price_history_one_open_per_sub')
      .on(t.subscriptionId)
      .where(sql`${t.effectiveTo} is null`)
  ]
)

export type PriceHistory = typeof subscriptionPriceHistory.$inferSelect
export type NewPriceHistory = typeof subscriptionPriceHistory.$inferInsert

export const users = sqliteTable('user', {
  id: uuid('id').primaryKey(),
  name: text('name'),
  email: text('email').notNull(),
  emailVerified: timestamp('emailVerified'),
  image: text('image')
})

// Backs the magic-link flow: a row is created when a link is sent and consumed
// (deleted) on verify.
export const verificationTokens = sqliteTable(
  'verificationToken',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires').notNull()
  },
  (vt) => [primaryKey({ columns: [vt.identifier, vt.token] })]
)

// Fixed-window counters for throttling abuse-prone endpoints (e.g. the magic
// link action). `key` encodes both the endpoint and the dimension being limited,
// e.g. "magic-link:email:foo@bar.com" or "magic-link:ip:1.2.3.4". A row lives
// only as long as its window; expired rows are reset in place on the next hit.
export const rateLimits = sqliteTable('rate_limit', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  expiresAt: timestamp('expires_at').notNull()
})
