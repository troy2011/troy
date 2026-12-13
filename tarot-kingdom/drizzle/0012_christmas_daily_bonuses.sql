CREATE TABLE `christmas_daily_bonuses` (
	`user_id` text NOT NULL,
	`jst_day` text NOT NULL,
	`code` text NOT NULL,
	PRIMARY KEY(`user_id`, `jst_day`)
);
