CREATE TABLE `actions` (
	`code` text NOT NULL,
	`user_id` text NOT NULL,
	`action_id` text NOT NULL,
	PRIMARY KEY(`code`, `user_id`, `action_id`)
);
--> statement-breakpoint
CREATE TABLE `active_players` (
	`user_id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`rating` integer DEFAULT 1000 NOT NULL,
	`games` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rating_results` (
	`code` text NOT NULL,
	`user_id` text NOT NULL,
	`previous` integer NOT NULL,
	`rating` integer NOT NULL,
	PRIMARY KEY(`code`, `user_id`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`mutation` text NOT NULL,
	`state` text NOT NULL,
	`updated_at` integer NOT NULL
);
