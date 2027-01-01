-- Additive only; apply after ops/hri-schema.sql in staging.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS hacsec_hri_topics (id TEXT PRIMARY KEY, label TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS hacsec_hri_events (
 id TEXT PRIMARY KEY, identity_key TEXT NOT NULL UNIQUE, topic_id TEXT REFERENCES hacsec_hri_topics(id),
 event_type TEXT NOT NULL, primary_entity TEXT, event_at TEXT, disclosure_at TEXT,
 signature_json TEXT NOT NULL CHECK(json_valid(signature_json)), created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE IF NOT EXISTS hacsec_hri_source_records (
 id INTEGER PRIMARY KEY, canonical_url TEXT NOT NULL UNIQUE, source_name TEXT NOT NULL, first_seen INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE IF NOT EXISTS hacsec_hri_source_snapshots (
 id INTEGER PRIMARY KEY, source_id INTEGER NOT NULL REFERENCES hacsec_hri_source_records(id),
 content_hash TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, published_at TEXT, source_updated_at TEXT,
 collected_at INTEGER NOT NULL DEFAULT(unixepoch()), UNIQUE(source_id,content_hash)
);
CREATE TABLE IF NOT EXISTS hacsec_hri_event_sources (
 event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id), source_id INTEGER NOT NULL REFERENCES hacsec_hri_source_records(id),
 PRIMARY KEY(event_id,source_id)
);
CREATE TABLE IF NOT EXISTS hacsec_hri_source_dependencies (
 source_id INTEGER NOT NULL REFERENCES hacsec_hri_source_records(id), origin_id INTEGER NOT NULL REFERENCES hacsec_hri_source_records(id),
 CHECK(source_id<>origin_id), PRIMARY KEY(source_id,origin_id)
);
CREATE TABLE IF NOT EXISTS hacsec_hri_event_identifiers (
 event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id), identifier TEXT NOT NULL, PRIMARY KEY(event_id,identifier)
);
CREATE INDEX IF NOT EXISTS hri_v2_identifier_idx ON hacsec_hri_event_identifiers(identifier);
CREATE TABLE IF NOT EXISTS hacsec_hri_event_facts (
 id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id), fact_key TEXT NOT NULL,
 statement TEXT NOT NULL, weight INTEGER NOT NULL CHECK(weight BETWEEN 0 AND 10), status TEXT NOT NULL CHECK(status IN('CONFIRMED','ALLEGED','CONTRADICTED','CORRECTED')),
 created_at INTEGER NOT NULL DEFAULT(unixepoch()), UNIQUE(event_id,fact_key)
);
CREATE TABLE IF NOT EXISTS hacsec_hri_fact_evidence (
 fact_id TEXT NOT NULL REFERENCES hacsec_hri_event_facts(id), snapshot_id INTEGER NOT NULL REFERENCES hacsec_hri_source_snapshots(id),
 evidence_note TEXT NOT NULL, PRIMARY KEY(fact_id,snapshot_id)
);
CREATE TABLE IF NOT EXISTS hacsec_hri_event_articles (
 event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id), language TEXT NOT NULL CHECK(language IN('pt','en','es')),
 post_id INTEGER NOT NULL REFERENCES posts(id), kind TEXT NOT NULL CHECK(kind IN('PRIMARY','FOLLOWUP')), PRIMARY KEY(event_id,language,post_id), UNIQUE(post_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS hri_v2_primary_article ON hacsec_hri_event_articles(event_id,language) WHERE kind='PRIMARY';
CREATE TABLE IF NOT EXISTS hacsec_hri_v2_assessments (
 id TEXT PRIMARY KEY, candidate_id INTEGER NOT NULL REFERENCES hacsec_hri_candidates(id),
 reviewer TEXT NOT NULL, history_digest TEXT NOT NULL, assessment_json TEXT NOT NULL CHECK(json_valid(assessment_json)),
 action TEXT NOT NULL,hri REAL NOT NULL,hdi REAL,hni REAL,hei REAL,htr REAL,hpi REAL,created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE INDEX IF NOT EXISTS hri_v2_assessments_candidate ON hacsec_hri_v2_assessments(candidate_id,created_at);
CREATE TABLE IF NOT EXISTS hacsec_hri_publication_intents (
 id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL UNIQUE REFERENCES hacsec_hri_v2_assessments(id),
 event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id), language TEXT NOT NULL CHECK(language IN('pt','en','es')),
 state TEXT NOT NULL DEFAULT 'REVIEW' CHECK(state IN('REVIEW','CANCELLED','COMPLETED')),
 created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE UNIQUE INDEX IF NOT EXISTS hri_v2_pending_intent ON hacsec_hri_publication_intents(event_id,language) WHERE state='REVIEW';

CREATE TABLE IF NOT EXISTS hacsec_hri_registry_guard (
 id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL DEFAULT 0, last_operation TEXT
);
INSERT OR IGNORE INTO hacsec_hri_registry_guard(id) VALUES(1);
CREATE TABLE IF NOT EXISTS hacsec_hri_candidate_events (
 candidate_id INTEGER PRIMARY KEY REFERENCES hacsec_hri_candidates(id), event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id),
 assessment_id TEXT NOT NULL REFERENCES hacsec_hri_v2_assessments(id), created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE TABLE IF NOT EXISTS hacsec_hri_registry_audit (
 operation_id TEXT PRIMARY KEY, event_id TEXT NOT NULL REFERENCES hacsec_hri_events(id),
 candidate_id INTEGER NOT NULL REFERENCES hacsec_hri_candidates(id), reviewer TEXT NOT NULL,
 details_json TEXT NOT NULL CHECK(json_valid(details_json)), created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
