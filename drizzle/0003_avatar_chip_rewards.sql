CREATE TABLE `avatar_chip_rewards` (
	`code` text NOT NULL,
	`user_id` text NOT NULL,
	`gold` integer NOT NULL,
	`mutation` text NOT NULL,
	`credited` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`code`, `user_id`),
	CONSTRAINT "avatar_chip_rewards_valid_gold" CHECK(typeof("avatar_chip_rewards"."gold") = 'integer' AND "avatar_chip_rewards"."gold" > 0)
);
