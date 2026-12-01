import { sql } from 'drizzle-orm'
import { rateLimits, toSqlTimestamp } from '@nuxthub/db/schema'

export type RateLimitResult = {
  /** Whether this request is within the allowed budget for the window. */
  ok: boolean
  /** Requests remaining in the current window (0 once blocked). */
  remaining: number
  /** When the current window resets and the budget refills. */
  resetAt: Date
}

/**
 * Fixed-window rate limiter backed by the database (SQLite / Turso).
 *
 * Performs a single atomic upsert: it inserts a fresh window or, on conflict,
 * either resets the counter (if the previous window has elapsed) or increments
 * it. The decision happens in one statement, so concurrent requests racing on
 * the same key cannot both slip through. "Now" and the window end are computed
 * here and passed in the stored timestamp text format ('YYYY-MM-DD HH:MM:SS.fff'
 * UTC), which sorts chronologically, so the SQL stays portable (no `now()` or
 * `interval`).
 *
 * @param key    Stable identifier for the thing being limited (endpoint + dimension).
 * @param limit  Max requests allowed per window.
 * @param windowSeconds Window length in seconds.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = new Date()
  const windowEnd = new Date(now.getTime() + windowSeconds * 1000)
  const nowText = toSqlTimestamp(now)
  const windowEndText = toSqlTimestamp(windowEnd)

  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, expiresAt: windowEnd })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.expiresAt} < ${nowText} then 1 else ${rateLimits.count} + 1 end`,
        expiresAt: sql`case when ${rateLimits.expiresAt} < ${nowText} then ${windowEndText} else ${rateLimits.expiresAt} end`
      }
    })
    .returning({ count: rateLimits.count, expiresAt: rateLimits.expiresAt })

  const count = row?.count ?? 1
  const resetAt = row?.expiresAt ?? windowEnd

  return {
    ok: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt
  }
}
