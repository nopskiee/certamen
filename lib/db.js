'use strict';
const fs = require('node:fs');
const path = require('node:path');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (e) {
  console.error('\n[SmartCourt] Modul bawaan "node:sqlite" tidak tersedia.');
  console.error('Aplikasi ini butuh Node.js >= 22.13 (versi kamu: ' + process.version + ').');
  console.error('Silakan upgrade Node.js: https://nodejs.org\n');
  process.exit(1);
}

const file = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'smartcourt.db');
if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new DatabaseSync(file);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, pass_hash TEXT, salt TEXT,
  area TEXT, lat REAL, lng REAL, is_bot INTEGER NOT NULL DEFAULT 0,
  fp_sum REAL NOT NULL DEFAULT 0, fp_n INTEGER NOT NULL DEFAULT 0, tag_seed TEXT NOT NULL DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sports(id INTEGER PRIMARY KEY, key TEXT UNIQUE NOT NULL, name TEXT NOT NULL, icon TEXT, unit TEXT);
CREATE TABLE IF NOT EXISTS ratings(
  user_id INTEGER NOT NULL, sport_id INTEGER NOT NULL, elo INTEGER NOT NULL,
  games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, sport_id));
CREATE TABLE IF NOT EXISTS venues(id INTEGER PRIMARY KEY, name TEXT, area TEXT, address TEXT, lat REAL, lng REAL, hue INTEGER, amenities TEXT);
CREATE TABLE IF NOT EXISTS courts(id INTEGER PRIMARY KEY, venue_id INTEGER NOT NULL, sport_id INTEGER NOT NULL, name TEXT, price INTEGER NOT NULL, surface TEXT);
CREATE TABLE IF NOT EXISTS bookings(
  id INTEGER PRIMARY KEY, court_id INTEGER NOT NULL, user_id INTEGER NOT NULL, date TEXT NOT NULL,
  start_hour INTEGER NOT NULL, hours INTEGER NOT NULL, total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed', match_id INTEGER, seed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
-- Satu baris per jam terpakai. PRIMARY KEY menjamin tidak ada double booking di level database.
CREATE TABLE IF NOT EXISTS slots(
  court_id INTEGER NOT NULL, date TEXT NOT NULL, hour INTEGER NOT NULL, booking_id INTEGER NOT NULL,
  PRIMARY KEY(court_id, date, hour));
CREATE TABLE IF NOT EXISTS requests(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, sport_id INTEGER NOT NULL, date TEXT NOT NULL,
  from_hour INTEGER NOT NULL, to_hour INTEGER NOT NULL, duration INTEGER NOT NULL, max_km REAL NOT NULL,
  lat REAL, lng REAL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS matches(
  id INTEGER PRIMARY KEY, sport_id INTEGER NOT NULL, p1 INTEGER NOT NULL, p2 INTEGER NOT NULL,
  request_id INTEGER, booking_id INTEGER, date TEXT NOT NULL, start_hour INTEGER NOT NULL, hours INTEGER NOT NULL,
  status TEXT NOT NULL, reported_by INTEGER, winner_id INTEGER, score_text TEXT, cancelled_by INTEGER, late_cancel INTEGER DEFAULT 0,
  e1_before INTEGER, e2_before INTEGER, e1_delta INTEGER, e2_delta INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS fairplay(
  id INTEGER PRIMARY KEY, match_id INTEGER NOT NULL, rater_id INTEGER NOT NULL, ratee_id INTEGER NOT NULL,
  stars INTEGER NOT NULL, eff REAL NOT NULL, tags TEXT NOT NULL DEFAULT '',
  UNIQUE(match_id, rater_id));
CREATE INDEX IF NOT EXISTS idx_req ON requests(sport_id, date, status);
CREATE INDEX IF NOT EXISTS idx_match_p ON matches(p1, p2);
`);

let depth = 0;
/** Transaksi dengan dukungan bersarang (SAVEPOINT). */
function tx(fn) {
  const level = ++depth;
  const sp = 'sp' + level;
  db.exec(level === 1 ? 'BEGIN IMMEDIATE' : 'SAVEPOINT ' + sp);
  try {
    const r = fn();
    db.exec(level === 1 ? 'COMMIT' : 'RELEASE ' + sp);
    return r;
  } catch (e) {
    if (level === 1) db.exec('ROLLBACK');
    else db.exec('ROLLBACK TO ' + sp + '; RELEASE ' + sp);
    throw e;
  } finally { depth--; }
}

const q = {
  get: (sql, ...a) => db.prepare(sql).get(...a),
  all: (sql, ...a) => db.prepare(sql).all(...a),
  run: (sql, ...a) => db.prepare(sql).run(...a),
};

module.exports = { db, tx, q };
