CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  calendar_id TEXT NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
  note_id TEXT REFERENCES notes(id) ON DELETE SET NULL,
  tier TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  status TEXT NOT NULL,
  stripe_session_id TEXT UNIQUE,
  stripe_event_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_purchases_calendar ON purchases(calendar_id);
CREATE INDEX IF NOT EXISTS idx_notes_writer ON notes(writer_token);
CREATE INDEX IF NOT EXISTS idx_notes_door ON notes(calendar_id, door);
