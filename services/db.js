const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const logger = require('../utils/logger');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'vanessa.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS calls (
    callSid TEXT PRIMARY KEY,
    phoneNumber TEXT,
    startTime INTEGER NOT NULL,
    endTime INTEGER,
    duration INTEGER,
    status TEXT NOT NULL DEFAULT 'active',
    qualified INTEGER NOT NULL DEFAULT 0,
    intent TEXT DEFAULT 'unknown',
    endReason TEXT,
    details TEXT NOT NULL DEFAULT '{}'
  );

  CREATE TABLE IF NOT EXISTS transcripts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    callSid TEXT NOT NULL REFERENCES calls(callSid) ON DELETE CASCADE,
    speaker TEXT NOT NULL,
    text TEXT NOT NULL,
    timestamp INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_transcripts_callSid ON transcripts(callSid);
  CREATE INDEX IF NOT EXISTS idx_calls_status_startTime ON calls(status, startTime);
`);

logger.info(`Using SQLite database at ${DB_PATH}`);

module.exports = db;
