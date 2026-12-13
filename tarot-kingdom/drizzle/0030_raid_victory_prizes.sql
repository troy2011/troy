CREATE TABLE kraken_raid_victory_policy (
  id INTEGER PRIMARY KEY CHECK(id=1),
  legacy_through_level INTEGER NOT NULL
);
--> statement-breakpoint
INSERT INTO kraken_raid_victory_policy (id,legacy_through_level)
SELECT 1,COALESCE(MAX(level),0) FROM kraken_raid_milestones WHERE defeated_at IS NOT NULL;
--> statement-breakpoint
CREATE TABLE kraken_raid_victory_claims (
  threshold INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  points INTEGER NOT NULL CHECK(points BETWEEN 1 AND 100),
  flag INTEGER NOT NULL DEFAULT 0 CHECK(flag IN (0,1)),
  PRIMARY KEY(threshold,user_id)
);
--> statement-breakpoint
CREATE TRIGGER kraken_raid_credit_victory_claim
AFTER INSERT ON kraken_raid_victory_claims
BEGIN
  INSERT INTO avatar_wallets(user_id,gold) VALUES(NEW.user_id,NEW.points)
  ON CONFLICT(user_id) DO UPDATE SET gold=avatar_wallets.gold+excluded.gold;
END;
