-- LINK changes which existing profile LINE opens. No gameplay rows are moved or copied.
CREATE TABLE line_browser_links (
  line_id TEXT PRIMARY KEY NOT NULL CHECK(line_id LIKE 'troy:line:%'),
  guest_id TEXT NOT NULL REFERENCES profiles(user_id) CHECK(guest_id LIKE 'tarot:guest:%'),
  linked_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX line_browser_links_guest_unique ON line_browser_links(guest_id);
--> statement-breakpoint
-- An older request must not start a room under the unused LINE identity after linking.
CREATE TRIGGER line_link_guard_old_room
BEFORE INSERT ON active_players
WHEN EXISTS (SELECT 1 FROM line_browser_links WHERE line_id=NEW.user_id)
BEGIN
  SELECT RAISE(ABORT,'line_link_refresh_required');
END;
