ALTER TABLE `kraken_raid_milestones` ADD `defeated_at` integer;
--> statement-breakpoint
-- No exact killing instant exists for old trial data. Use opening as a conservative
-- cutoff so no still-open historical receipt is charged for unprovable extra time.
UPDATE kraken_raid_milestones SET defeated_at=opened_at
 WHERE 3000<=(SELECT COALESCE(SUM(cannon_damage),0) FROM kraken_raid_runs WHERE jst_day='raid-'||threshold);
