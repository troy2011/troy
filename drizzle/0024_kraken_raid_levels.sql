ALTER TABLE kraken_raid_milestones ADD COLUMN level integer NOT NULL DEFAULT 1 CHECK (level>=1);
--> statement-breakpoint
ALTER TABLE kraken_raid_milestones ADD COLUMN max_hp integer NOT NULL DEFAULT 3000 CHECK (max_hp>0);
--> statement-breakpoint
CREATE TABLE kraken_raid_launch (
 id integer PRIMARY KEY NOT NULL CHECK (id=1),
 baseline_threshold integer NOT NULL,
 crimson_baseline_threshold integer NOT NULL
);
--> statement-breakpoint
-- Keep recorded victories, but do not launch past thresholds retroactively.
INSERT INTO kraken_raid_launch (id,baseline_threshold,crimson_baseline_threshold)
SELECT 1, CASE WHEN EXISTS(SELECT 1 FROM kraken_raid_milestones) THEN 0 ELSE COUNT(DISTINCT k.code) / 10 * 10 END,
 (SELECT COUNT(DISTINCT code) / 5 * 5 FROM crimson_kraken_history WHERE defeated=1)
FROM kraken_encounters k
WHERE k.defeated=1
AND NOT EXISTS(SELECT 1 FROM crimson_kraken_history c WHERE c.code=k.code AND c.user_id=k.user_id);

--> statement-breakpoint
CREATE TRIGGER kraken_raid_crimson_caller
AFTER UPDATE OF defeated ON crimson_kraken_encounters
WHEN OLD.defeated=0 AND NEW.defeated=1
BEGIN
  INSERT INTO kraken_raid_callers(threshold,display_name)
  SELECT 100000000+wins.n, trim(json_extract(player.value,'$.name'))
  FROM rooms r JOIN json_each(r.state,'$.members') player
  CROSS JOIN (SELECT COUNT(DISTINCT code) AS n FROM crimson_kraken_history WHERE defeated=1) wins
  WHERE r.code=NEW.code
    AND json_extract(r.state,'$.owner')=NEW.user_id
    AND json_extract(player.value,'$.id')=NEW.user_id
    AND json_extract(r.state,'$.status')='finished'
    AND json_extract(r.state,'$.kraken')=1
    AND json_extract(r.state,'$.crimsonKraken')=1
    AND json_extract(r.state,'$.raid') IS NULL
    AND NOT EXISTS(SELECT 1 FROM crimson_kraken_history h WHERE h.code=NEW.code AND h.user_id<>NEW.user_id AND h.defeated=1)
    AND json_type(player.value,'$.name')='text'
    AND length(trim(json_extract(player.value,'$.name'))) BETWEEN 1 AND 60
    AND wins.n>0 AND wins.n%5=0
  ON CONFLICT(threshold) DO NOTHING;
END;
