CREATE TABLE `__new_kraken_raid_runs` (
	`jst_day` text NOT NULL,
	`user_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`ship_id` text NOT NULL,
	`multiplier` integer NOT NULL,
	`start_chips` integer NOT NULL,
	`damage` integer,
	`cannon_damage` integer DEFAULT 0 NOT NULL,
	`settled_at` integer,
	`oil_spent_ms` integer DEFAULT 0 NOT NULL,
	`oil_day` text DEFAULT 'legacy' NOT NULL,
	PRIMARY KEY(`jst_day`, `user_id`, `code`),
	CONSTRAINT "raid_oil_spent" CHECK("__new_kraken_raid_runs"."oil_spent_ms" BETWEEN 0 AND 360000),
	CONSTRAINT "raid_multiplier" CHECK("__new_kraken_raid_runs"."multiplier" BETWEEN 100 AND 200),
	CONSTRAINT "raid_damage" CHECK("__new_kraken_raid_runs"."damage" >= 0),
	CONSTRAINT "raid_cannon_damage" CHECK("__new_kraken_raid_runs"."cannon_damage" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_kraken_raid_runs`("jst_day", "user_id", "code", "name", "ship_id", "multiplier", "start_chips", "damage", "cannon_damage", "settled_at", "oil_spent_ms", "oil_day") SELECT "jst_day", "user_id", "code", "name", "ship_id", "multiplier", "start_chips", "damage", "cannon_damage", "settled_at", "oil_spent_ms", "oil_day" FROM `kraken_raid_runs`;--> statement-breakpoint
DROP TABLE `kraken_raid_runs`;--> statement-breakpoint
ALTER TABLE `__new_kraken_raid_runs` RENAME TO `kraken_raid_runs`;--> statement-breakpoint
CREATE UNIQUE INDEX `kraken_raid_active_seat` ON `kraken_raid_runs` (`jst_day`,`user_id`) WHERE "kraken_raid_runs"."settled_at" IS NULL;--> statement-breakpoint
CREATE INDEX `kraken_raid_ranking_idx` ON `kraken_raid_runs` (`jst_day`,`damage`);--> statement-breakpoint
CREATE INDEX `kraken_raid_runs_code_idx` ON `kraken_raid_runs` (`code`);--> statement-breakpoint
CREATE INDEX `kraken_raid_personal_oil_idx` ON `kraken_raid_runs` (`user_id`,`oil_day`);--> statement-breakpoint
CREATE INDEX `kraken_raid_cannon_ranking_idx` ON `kraken_raid_runs` (`jst_day`,`cannon_damage`);