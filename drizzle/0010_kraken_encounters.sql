CREATE TABLE IF NOT EXISTS `kraken_encounters` (
  `user_id` text NOT NULL,
  `code` text NOT NULL,
  `defeated` integer NOT NULL DEFAULT 0,
  PRIMARY KEY (`user_id`, `code`),
  CONSTRAINT `kraken_encounters_defeated_boolean` CHECK (`defeated` IN (0, 1))
);
