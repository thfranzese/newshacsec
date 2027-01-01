# Editorial polish and inbound SEO/GEO
- Keep the current editorial grid, serif titles, monochrome palette and orange #D93700. No landing-page hero, no extra social links on homepage.
- Only EN/PT/ES active in Paraglide. Public UI translation pass; the remaining keys deliberately retain English until professional translation. Articles are not translated by the language picker. Do not emit hreflang for nonexistent localized article URLs.
- Public HTML is not shared in the URL-only Worker cache because locale and session context vary. Existing anonymous public API/feed cache remains, with a shorter public CDN TTL. Confirm headers and cache behavior in staging.
- Contextual article-end CTA with UTM referral attribution; no interstitial or gated reading. Existing RSS remains the retention channel.
- Preserve canonical URLs; remove retired friend-links from sitemap; mark HACSEC as publisher. Validate structured data and canonical URLs after build.
- Content strategy: original evidence-backed research, source attribution, date of event vs publication, practical defensive takeaways, useful internal related links, and HRI novelty review. Measure organic indexed pages, impressions, CTR, engaged reads and qualified referrals. No claims of ranking guarantees or AI indexing guarantees.
- Deployment remains pending CI and preservation of the production auth configuration.

## Discoverability and reliability
- Tag filters use actual links, with topic-specific titles. Sitemap remains the complete article discovery mechanism. Infinite scroll retains a manual load button.
- Article CTA adds slug-level referral attribution. RSS uses published snapshots instead of editable draft content.
- Short five-minute post cache TTL, filter-aware keys, and initial version bump corrected; related caches tied to list version. No production purge or deployment from this branch.
- Targets to track after launch: indexed eligible articles / submitted URLs, valid canonical coverage, organic CTR per cluster, related-article clicks, qualified referrals to HACSEC and duplicate escape rate. Establish a baseline first; targets are not measured performance.
