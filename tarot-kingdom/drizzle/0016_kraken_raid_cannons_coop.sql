ALTER TABLE kraken_raid_runs ADD COLUMN cannon_damage integer NOT NULL DEFAULT 0 CONSTRAINT raid_cannon_damage CHECK(cannon_damage >= 0);
--> statement-breakpoint
DROP INDEX kraken_raid_runs_code_unique;
--> statement-breakpoint
CREATE INDEX kraken_raid_runs_code_idx ON kraken_raid_runs (code);
--> statement-breakpoint
CREATE INDEX kraken_raid_cannon_ranking_idx ON kraken_raid_runs (jst_day, cannon_damage);
