CREATE TABLE `played_roles` (
	`user_id` text NOT NULL,
	`code` text NOT NULL,
	`action_id` text NOT NULL,
	`role_key` text NOT NULL,
	PRIMARY KEY(`user_id`, `code`, `action_id`)
);
