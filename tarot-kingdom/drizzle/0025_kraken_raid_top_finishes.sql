CREATE TABLE `kraken_raid_top_finishes` (
	`user_id` text NOT NULL,
	`threshold` integer NOT NULL,
	PRIMARY KEY(`user_id`, `threshold`)
);

--> statement-breakpoint
-- The first accepted lethal hit stamps the milestone in its own transaction.
-- Installing this trigger also covers in-flight v185 clients without replaying history.
CREATE TRIGGER kraken_raid_award_top_finishes
AFTER UPDATE OF defeated_at ON kraken_raid_milestones
WHEN OLD.defeated_at IS NULL AND NEW.defeated_at IS NOT NULL
BEGIN
  INSERT INTO kraken_raid_top_finishes(user_id, threshold)
  SELECT user_id, NEW.threshold FROM (
    SELECT user_id, DENSE_RANK() OVER (ORDER BY SUM(cannon_damage) DESC) AS place
    FROM kraken_raid_runs
    WHERE jst_day = 'raid-' || NEW.threshold
    GROUP BY user_id HAVING SUM(cannon_damage) > 0
  )
  WHERE place = 1
  ON CONFLICT(user_id, threshold) DO NOTHING;
END;
