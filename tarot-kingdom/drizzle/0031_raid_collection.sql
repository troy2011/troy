ALTER TABLE kraken_raid_runs ADD COLUMN oil_spent_extra_ms integer NOT NULL DEFAULT 0 CHECK(oil_spent_extra_ms BETWEEN 0 AND 231000);
--> statement-breakpoint
ALTER TABLE kraken_raid_runs ADD COLUMN collection_multiplier integer CHECK(collection_multiplier >= 100);
--> statement-breakpoint
ALTER TABLE avatar_ownership ADD COLUMN raid_oil_earned_day text;
--> statement-breakpoint
CREATE TRIGGER raid_oil_avatar_earned AFTER UPDATE OF applied ON avatar_ownership
WHEN OLD.applied=0 AND NEW.applied=1 AND NEW.raid_oil_earned_day IS NULL
BEGIN
  UPDATE avatar_ownership SET raid_oil_earned_day=date('now','+9 hours') WHERE user_id=NEW.user_id AND avatar_id=NEW.avatar_id;
END;
--> statement-breakpoint
CREATE TRIGGER raid_oil_avatar_insert AFTER INSERT ON avatar_ownership
WHEN NEW.applied=1 AND NEW.raid_oil_earned_day IS NULL
BEGIN
  UPDATE avatar_ownership SET raid_oil_earned_day=date('now','+9 hours') WHERE user_id=NEW.user_id AND avatar_id=NEW.avatar_id;
END;
--> statement-breakpoint
CREATE TABLE raid_collection_policy (
  id integer PRIMARY KEY CHECK(id=1),
  start_day text NOT NULL DEFAULT (date('now','+9 hours'))
);
