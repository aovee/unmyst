/**
 * A notification, computed on request from the user's subscriptions (nothing
 * is stored). The client turns `kind` + fields into localized text, so the
 * server stays language-neutral.
 */
export type AppNotificationKind =
  | 'charge-soon'
  | 'trial-ending'
  | 'renewal-soon'
  | 'resuming'
  | 'price-change'

export interface AppNotification {
  /** Stable id, so "already seen" survives reloads (kind + subscription + date). */
  id: string
  kind: AppNotificationKind
  subscriptionId: string
  service: string
  /** The event's day, ISO 'YYYY-MM-DD'. */
  date: string
  /** Your share, in cents. */
  amount: number
  currency: string
  /** trial-ending: whether it turns paid on its own. */
  autoConvert?: boolean
  /** price-change: the previous price, in cents. */
  previousAmount?: number
}
