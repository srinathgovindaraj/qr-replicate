export const CREATE_TICKETS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY NOT NULL,
  label TEXT NOT NULL,
  payload TEXT NOT NULL,
  payload_hash TEXT NOT NULL UNIQUE,
  payload_length INTEGER NOT NULL,
  byte_length INTEGER NOT NULL,
  qr_version INTEGER,
  error_correction TEXT NOT NULL DEFAULT 'M',
  verified INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'camera',
  scanned_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
`;

export const CREATE_TICKETS_INDEX_SQL = `
CREATE INDEX IF NOT EXISTS idx_tickets_scanned_at ON tickets (scanned_at DESC);
`;

export const CREATE_SETTINGS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`;
