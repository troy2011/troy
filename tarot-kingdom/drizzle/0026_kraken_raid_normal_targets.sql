CREATE TABLE `kraken_raid_normal_targets` (
	`previous_threshold` integer PRIMARY KEY NOT NULL,
	`next_threshold` integer NOT NULL
);
--> statement-breakpoint
-- A match already in progress can finish before the next target is known.
-- Retain its settled caller privately; only the selected milestone reads it.
DROP TRIGGER kraken_raid_milestone_caller;
--> statement-breakpoint
CREATE TRIGGER kraken_raid_milestone_caller
AFTER UPDATE OF defeated ON kraken_encounters
WHEN OLD.defeated=0 AND NEW.defeated=1
BEGIN
  INSERT INTO kraken_raid_callers(threshold,display_name)
  SELECT wins.n, trim(json_extract(player.value,'$.name'))
  FROM rooms r
  JOIN json_each(r.state,'$.members') player
  CROSS JOIN (
    SELECT COUNT(DISTINCT k.code) AS n FROM kraken_encounters k
    WHERE k.defeated=1 AND NOT EXISTS (
      SELECT 1 FROM crimson_kraken_history c WHERE c.code=k.code AND c.user_id=k.user_id
    )
  ) wins
  WHERE r.code=NEW.code
    AND json_extract(r.state,'$.owner')=NEW.user_id
    AND json_extract(player.value,'$.id')=NEW.user_id
    AND json_extract(r.state,'$.status')='finished'
    AND json_extract(r.state,'$.kraken')=1
    AND COALESCE(json_extract(r.state,'$.crimsonKraken'),0)=0
    AND json_extract(r.state,'$.raid') IS NULL
    AND NOT EXISTS (SELECT 1 FROM crimson_kraken_history h WHERE h.code=NEW.code AND h.user_id=NEW.user_id)
    AND NOT EXISTS (
      SELECT 1 FROM kraken_encounters prior WHERE prior.code=NEW.code AND prior.defeated=1 AND prior.user_id<>NEW.user_id
        AND NOT EXISTS(SELECT 1 FROM crimson_kraken_history h WHERE h.code=prior.code AND h.user_id=prior.user_id)
    )
    AND json_type(player.value,'$.name')='text'
    AND length(trim(json_extract(player.value,'$.name'))) BETWEEN 1 AND 60
    AND wins.n>0
  ON CONFLICT(threshold) DO NOTHING;
END;
