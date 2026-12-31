CREATE TABLE `diag_captures` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`username` text NOT NULL,
	`image_blob_key` text NOT NULL,
	`image_sha256` text NOT NULL,
	`diag_json` text NOT NULL,
	`verdict_json` text,
	`created_at` integer NOT NULL
);
