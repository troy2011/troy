ALTER TABLE `kraken_raid_runs` ADD `oil_day` text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
-- Old previews did not record a departure date. Use their settlement timestamp
-- or, for an active receipt, its last persisted room timestamp. New departures
-- always write an explicit day; historical damage and payout receipts stay intact.
UPDATE kraken_raid_runs SET oil_day=COALESCE(
  date(COALESCE(settled_at,(SELECT updated_at FROM rooms WHERE rooms.code=kraken_raid_runs.code),
    (SELECT opened_at FROM kraken_raid_milestones WHERE 'raid-'||threshold=kraken_raid_runs.jst_day))/1000,'unixepoch','+9 hours'),
  CASE WHEN jst_day GLOB '????-??-??' THEN jst_day END,'legacy');--> statement-breakpoint
CREATE INDEX `kraken_raid_personal_oil_idx` ON `kraken_raid_runs` (`user_id`,`oil_day`);