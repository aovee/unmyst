-- Baseline for the move from Postgres to SQLite (Turso). The production
-- database already has these tables (data was transferred with them), so every
-- statement is IF NOT EXISTS: there it does nothing and is just recorded as
-- applied; on a fresh database it creates the tables. Dates are stored as text,
-- matching the transferred data (see server/db/schema.ts).

CREATE TABLE IF NOT EXISTS `rate_limit` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `subscription_price_history` (
	`id` text PRIMARY KEY NOT NULL,
	`subscription_id` text NOT NULL,
	`amount` integer NOT NULL,
	`currency` text DEFAULT 'EUR' NOT NULL,
	`cycle` text NOT NULL,
	`share_count` integer DEFAULT 1 NOT NULL,
	`effective_from` text NOT NULL,
	`effective_to` text,
	`source` text DEFAULT 'manual' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `price_history_one_open_per_sub` ON `subscription_price_history` (`subscription_id`) WHERE "subscription_price_history"."effective_to" is null;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`service` text NOT NULL,
	`description` text,
	`amount` integer NOT NULL,
	`currency` text DEFAULT 'EUR' NOT NULL,
	`cycle` text NOT NULL,
	`interval_count` integer DEFAULT 1 NOT NULL,
	`share_count` integer DEFAULT 1 NOT NULL,
	`anchor_date` text NOT NULL,
	`trial_duration_days` integer,
	`automatic_conversion` integer DEFAULT false NOT NULL,
	`trial_end_notified_at` text,
	`annual_price` integer,
	`suggestion_dismissed_at` text,
	`suggestion_dismissed_amount` integer,
	`status` text DEFAULT 'active' NOT NULL,
	`paused_at` text,
	`resume_at` text,
	`canceled_at` text,
	`category` text,
	`url` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`email` text NOT NULL,
	`emailVerified` text,
	`image` text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `verificationToken` (
	`identifier` text NOT NULL,
	`token` text NOT NULL,
	`expires` text NOT NULL,
	PRIMARY KEY(`identifier`, `token`)
);
