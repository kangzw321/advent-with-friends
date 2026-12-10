CREATE TABLE IF NOT EXISTS calendars (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  manage_hash TEXT NOT NULL,
  manage_salt TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  style TEXT NOT NULL,
  timezone TEXT NOT NULL,
  season_year INTEGER NOT NULL DEFAULT 2026,
  filled_count INTEGER NOT NULL DEFAULT 0,
  start_mode TEXT NOT NULL DEFAULT 'backfill',
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  calendar_id INTEGER NOT NULL REFERENCES calendars(id) ON DELETE CASCADE,
  door INTEGER NOT NULL,
  body TEXT NOT NULL,
  sender_name TEXT NOT NULL DEFAULT '',
  sticker TEXT NOT NULL DEFAULT 'heart',
  anonymous INTEGER NOT NULL DEFAULT 0,
  writer_token TEXT NOT NULL,
  client_note_id TEXT NOT NULL,
  wrap TEXT NOT NULL DEFAULT 'free',
  created_at TEXT NOT NULL,
  UNIQUE(calendar_id, writer_token, client_note_id)
);
CREATE INDEX IF NOT EXISTS notes_calendar_door ON notes(calendar_id, door);
CREATE INDEX IF NOT EXISTS notes_calendar_writer ON notes(calendar_id, writer_token);
CREATE TABLE IF NOT EXISTS replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  note_id INTEGER NOT NULL UNIQUE REFERENCES notes(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  calendar_code TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
