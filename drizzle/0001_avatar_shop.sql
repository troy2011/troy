CREATE TABLE `avatar_match_rewards` (
	`code` text NOT NULL,
	`user_id` text NOT NULL,
	`gold` integer NOT NULL,
	`mutation` text NOT NULL,
	`credited` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`code`, `user_id`),
	CONSTRAINT "avatar_match_rewards_valid_gold" CHECK("avatar_match_rewards"."gold" IN (10,15))
);
--> statement-breakpoint
CREATE TABLE `avatar_ownership` (
	`user_id` text NOT NULL,
	`avatar_id` integer NOT NULL,
	`mutation` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `avatar_id`),
	CONSTRAINT "avatar_ownership_valid_avatar" CHECK("avatar_ownership"."avatar_id" BETWEEN 0 AND 21)
);
--> statement-breakpoint
CREATE TABLE `avatar_wallets` (
	`user_id` text PRIMARY KEY NOT NULL,
	`gold` integer DEFAULT 0 NOT NULL,
	`starter_avatar_id` integer,
	`equipped_avatar_id` integer,
	CONSTRAINT "avatar_wallets_nonnegative_gold" CHECK("avatar_wallets"."gold" >= 0),
	CONSTRAINT "avatar_wallets_valid_starter" CHECK("avatar_wallets"."starter_avatar_id" BETWEEN 0 AND 6),
	CONSTRAINT "avatar_wallets_valid_equipped" CHECK("avatar_wallets"."equipped_avatar_id" BETWEEN 0 AND 21)
);
