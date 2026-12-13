CREATE TABLE `referral_claims` (
	`origin` text PRIMARY KEY NOT NULL,
	`player` text NOT NULL,
	`inviter` text NOT NULL,
	`closed` integer DEFAULT 0 NOT NULL,
	`carry_match` text,
	`match_code` text,
	`mutation` text,
	`month` text,
	`inviter_points` integer,
	`player_points` integer,
	`credited` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "referral_distinct" CHECK("referral_claims"."player" <> "referral_claims"."inviter" AND "referral_claims"."origin" <> "referral_claims"."inviter")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `referral_claims_player_unique` ON `referral_claims` (`player`);--> statement-breakpoint
CREATE INDEX `referral_month_idx` ON `referral_claims` (`inviter`,`month`,`inviter_points`);--> statement-breakpoint
CREATE INDEX `referral_receipt_idx` ON `referral_claims` (`match_code`,`mutation`);--> statement-breakpoint
CREATE TABLE `referral_codes` (
	`inviter` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `referral_codes_code_unique` ON `referral_codes` (`code`);