# HACSEC Intelligence Engine v1.0 — staging candidate
- Existing admin dashboard: /admin (not /admin/DEPOIS).
- Use ops/hri-schema.sql on a test D1; it is deliberately outside the conflicting migration history. Back up production before any approved application.
- Native Workers cron every four hours (disabled by HACSEC_HRI_ENABLED=false); manual admin collection shares the same one-run-per-slot lock.
- Two proposed RSS endpoints; validate HTTP/XML in staging. Reject redirects, enforce fixed HTTPS hosts, 512 KB and 10 entries/source. No model calls, no automatic publication.
- Scores 0–100 with per-dimension reasons, weighted total, explicit penalties and mandatory evidence gates. Reviewer and append-only assessment history are recorded. A related story requires explicit novelty classification; a material update requires new facts. READY_FOR_EDITOR is not a published article.
- Exact normalized content fingerprint + canonical URL unique constraints; source revisions are stored separately; near matches with lexical Jaccard and CVE/GHSA are sent to review rather than deleted. Existing CMS links and up to 200 recent article titles/summaries are considered; cross-language paraphrases and historical near matches are not guaranteed. Do not claim perfect deduplication.
- Metrics: scan count, accepted, duplicates, related, updates, irrelevant, errors per slot, status and average HRI, pending source updates. No AI usage. Set HACSEC_HRI_ENABLED=true only after CI, source validation and billing verification.
- Remaining: reviewer-friendly form replacing JSON editor, semantic multilingual embeddings (optional, budget guarded), source revision review UI, publication adapter, source validation and additional feeds. Never automatically publish unverified content.
- Existing CMS data preserved; no production schema or deploy changes made by this PR.
