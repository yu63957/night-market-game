CREATE TABLE `challenge_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`date` text NOT NULL,
	`score` integer NOT NULL,
	`served` integer NOT NULL,
	`items_sold` integer NOT NULL,
	`waste` integer NOT NULL,
	`prep` integer NOT NULL,
	`price_pct` integer NOT NULL,
	`focus` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `challenge_entries_account_date` ON `challenge_entries` (`account_id`,`date`);
