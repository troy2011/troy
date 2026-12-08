CREATE TABLE `christmas_daily_encounters` (
	`user_id` text NOT NULL,
	`jst_day` text NOT NULL,
	`code` text NOT NULL,
	PRIMARY KEY(`user_id`, `jst_day`)
);
--> statement-breakpoint
-- The initial release ran on December 5 JST only. Count already-started tables,
-- including forfeits, so this update does not grant another encounter that day.
INSERT OR IGNORE INTO christmas_daily_encounters(user_id,jst_day,code)
SELECT json_extract(state,'$.members[0].id'), '2026-12-05', code
FROM rooms
WHERE json_extract(state,'$.christmasEvent')=1
  AND json_extract(state,'$.ratedCpuEntry')=1
  AND json_extract(state,'$.members[0].id') IS NOT NULL
ORDER BY updated_at, code;
