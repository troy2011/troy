CREATE TABLE `troy_auth_grants` (
	`state` text PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`subject` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `troy_auth_grants_code_hash_unique` ON `troy_auth_grants` (`code_hash`);--> statement-breakpoint
CREATE INDEX `troy_auth_grants_expiry_idx` ON `troy_auth_grants` (`expires_at`);