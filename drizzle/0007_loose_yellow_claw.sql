CREATE TABLE `guest_browser_links` (
	`session_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`code_hash` text NOT NULL,
	`linked_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_browser_links_code_hash_unique` ON `guest_browser_links` (`code_hash`);--> statement-breakpoint
CREATE INDEX `guest_browser_links_user_idx` ON `guest_browser_links` (`user_id`);--> statement-breakpoint
CREATE TABLE `guest_transfer_codes` (
	`user_id` text PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_transfer_codes_code_hash_unique` ON `guest_transfer_codes` (`code_hash`);