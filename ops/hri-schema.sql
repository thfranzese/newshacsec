-- Apply to an isolated D1 first. Do not add to upstream migration history blindly.
CREATE TABLE IF NOT EXISTS hacsec_hri_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  canonical_url TEXT NOT NULL UNIQUE,
  content_hash TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL, summary TEXT NOT NULL, source TEXT NOT NULL,
  author TEXT, published_at TEXT, event_at TEXT, source_updated_at TEXT,
  topics_json TEXT NOT NULL, dedup_status TEXT NOT NULL, related_ref TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', assessment_json TEXT,
  hri REAL, reviewer TEXT, reviewed_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS hri_status_idx ON hacsec_hri_candidates(status,created_at);
CREATE TABLE IF NOT EXISTS hacsec_hri_updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, candidate_id INTEGER NOT NULL REFERENCES hacsec_hri_candidates(id),
  content_hash TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, published_at TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(candidate_id,content_hash)
);
CREATE TABLE IF NOT EXISTS hacsec_hri_runs (
  slot INTEGER PRIMARY KEY, started_at INTEGER NOT NULL DEFAULT (unixepoch()),
  finished_at INTEGER, scanned INTEGER NOT NULL DEFAULT 0, accepted INTEGER NOT NULL DEFAULT 0,
  duplicates INTEGER NOT NULL DEFAULT 0, related INTEGER NOT NULL DEFAULT 0,
  updates INTEGER NOT NULL DEFAULT 0, irrelevant INTEGER NOT NULL DEFAULT 0,
  errors_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS hacsec_hri_reviews (
  id TEXT PRIMARY KEY, candidate_id INTEGER NOT NULL REFERENCES hacsec_hri_candidates(id),
  reviewer TEXT NOT NULL, assessment_json TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS hri_reviews_candidate_idx ON hacsec_hri_reviews(candidate_id,created_at);
