CREATE TABLE `ship_ownership` (
  `user_id` text NOT NULL,
  `ship_id` text NOT NULL,
  `mutation` text NOT NULL,
  `applied` integer DEFAULT 0 NOT NULL,
  PRIMARY KEY(`user_id`,`ship_id`)
);
--> statement-breakpoint
CREATE TABLE `ship_loadouts` (
  `user_id` text PRIMARY KEY NOT NULL,
  `ship_id` text NOT NULL
);
