CREATE TABLE IF NOT EXISTS `crimson_kraken_encounters` (
	`user_id` text NOT NULL,
	`code` text NOT NULL,
	`defeated` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `code`),
	CONSTRAINT "crimson_kraken_encounters_defeated_boolean" CHECK("crimson_kraken_encounters"."defeated" IN (0,1))
);

--> statement-breakpoint
-- v156 receipts used the old table. Read verified Crimson rooms without a
-- bulk backfill, preserving old ordinary credits as issued.
CREATE VIEW IF NOT EXISTS crimson_kraken_history AS
SELECT user_id,code,defeated FROM crimson_kraken_encounters
UNION ALL
SELECT k.user_id,k.code,k.defeated
FROM kraken_encounters k JOIN rooms r ON r.code=k.code
WHERE json_extract(r.state,'$.owner')=k.user_id
  AND json_extract(r.state,'$.kraken')=1 AND json_extract(r.state,'$.crimsonKraken')=1
  AND NOT EXISTS (SELECT 1 FROM crimson_kraken_encounters c WHERE c.user_id=k.user_id AND c.code=k.code);
--> statement-breakpoint
-- On normal room writes, save verifiable legacy receipts before the room
-- changes or expires. New Crimson encounters already have a durable receipt.
CREATE TRIGGER IF NOT EXISTS legacy_crimson_before_room_update BEFORE UPDATE OF state ON rooms
WHEN json_extract(OLD.state,'$.kraken')=1 AND json_extract(OLD.state,'$.crimsonKraken')=1
BEGIN
  INSERT INTO crimson_kraken_encounters(user_id,code,defeated)
  SELECT user_id,code,defeated FROM kraken_encounters
  WHERE code=OLD.code AND user_id=json_extract(OLD.state,'$.owner')
  ON CONFLICT(user_id,code) DO UPDATE SET defeated=MAX(crimson_kraken_encounters.defeated,excluded.defeated);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS legacy_crimson_before_room_delete BEFORE DELETE ON rooms
WHEN json_extract(OLD.state,'$.kraken')=1 AND json_extract(OLD.state,'$.crimsonKraken')=1
BEGIN
  INSERT INTO crimson_kraken_encounters(user_id,code,defeated)
  SELECT user_id,code,defeated FROM kraken_encounters
  WHERE code=OLD.code AND user_id=json_extract(OLD.state,'$.owner')
  ON CONFLICT(user_id,code) DO UPDATE SET defeated=MAX(crimson_kraken_encounters.defeated,excluded.defeated);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS legacy_crimson_insert AFTER INSERT ON kraken_encounters
WHEN EXISTS (SELECT 1 FROM rooms r WHERE r.code=NEW.code AND json_extract(r.state,'$.owner')=NEW.user_id
  AND json_extract(r.state,'$.kraken')=1 AND json_extract(r.state,'$.crimsonKraken')=1)
BEGIN
  INSERT INTO crimson_kraken_encounters(user_id,code,defeated) VALUES(NEW.user_id,NEW.code,NEW.defeated)
  ON CONFLICT(user_id,code) DO UPDATE SET defeated=MAX(crimson_kraken_encounters.defeated,excluded.defeated);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS legacy_crimson_update AFTER UPDATE OF defeated ON kraken_encounters
WHEN EXISTS (SELECT 1 FROM rooms r WHERE r.code=NEW.code AND json_extract(r.state,'$.owner')=NEW.user_id
  AND json_extract(r.state,'$.kraken')=1 AND json_extract(r.state,'$.crimsonKraken')=1)
BEGIN
  INSERT INTO crimson_kraken_encounters(user_id,code,defeated) VALUES(NEW.user_id,NEW.code,NEW.defeated)
  ON CONFLICT(user_id,code) DO UPDATE SET defeated=MAX(crimson_kraken_encounters.defeated,excluded.defeated);
END;
