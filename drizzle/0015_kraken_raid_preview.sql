CREATE TABLE `kraken_raid_runs` (
	`jst_day` text NOT NULL,
	`user_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`ship_id` text NOT NULL,
	`multiplier` integer NOT NULL,
	`start_chips` integer NOT NULL,
	`damage` integer,
	`settled_at` integer,
	PRIMARY KEY(`jst_day`, `user_id`),
	CONSTRAINT "raid_multiplier" CHECK("kraken_raid_runs"."multiplier" BETWEEN 100 AND 110),
	CONSTRAINT "raid_damage" CHECK("kraken_raid_runs"."damage" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `kraken_raid_runs_code_unique` ON `kraken_raid_runs` (`code`);--> statement-breakpoint
CREATE INDEX `kraken_raid_ranking_idx` ON `kraken_raid_runs` (`jst_day`,`damage`);