CREATE TABLE `card_back_loadouts` (
	`user_id` text PRIMARY KEY NOT NULL,
	`card_back_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `card_back_ownership` (
	`user_id` text NOT NULL,
	`card_back_id` text NOT NULL,
	`mutation` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `card_back_id`)
);
