CREATE TABLE `christmas_leaderboard_peaks` (
	`user_id` text PRIMARY KEY NOT NULL,
	`peak_rating` integer NOT NULL
);
--> statement-breakpoint
WITH peaks AS (
  SELECT user_id, MAX(MAX(previous,rating)) AS high FROM rating_results GROUP BY user_id
)
INSERT INTO christmas_leaderboard_peaks(user_id,peak_rating)
SELECT p.user_id,MAX(p.rating,COALESCE(peaks.high,p.rating))
FROM profiles p LEFT JOIN peaks ON peaks.user_id=p.user_id
WHERE p.games>0 OR peaks.user_id IS NOT NULL;
