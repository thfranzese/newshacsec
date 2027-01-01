type HistoryRow={id:number; title:string; summary:string|null; status:string; revision:string|number|null};
async function sha(text:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,"0")).join("");}
export async function editorialHistory(db:D1Database){
 // Bounded interactive review. Refuse eligibility rather than imply a partial window is complete.
 const cap=500;
 const [posts,candidates,events,sources,updates,facts,identifiers,links,snapshots,dependencies,registry,articleLinks]=await db.batch([
  db.prepare("SELECT id,title,summary,status,updated_at AS revision FROM posts ORDER BY id LIMIT 501"),
  db.prepare("SELECT id,title,summary,status,content_hash AS revision FROM hacsec_hri_candidates ORDER BY id LIMIT 501"),
  db.prepare("SELECT id,identity_key,signature_json FROM hacsec_hri_events ORDER BY id LIMIT 501"),
  db.prepare("SELECT id,canonical_url FROM hacsec_hri_source_records ORDER BY id LIMIT 501"),
  db.prepare("SELECT id,candidate_id,content_hash,title,summary FROM hacsec_hri_updates ORDER BY id LIMIT 501"),
  db.prepare("SELECT id,event_id,fact_key,statement,status,weight FROM hacsec_hri_event_facts ORDER BY id LIMIT 501"),
  db.prepare("SELECT event_id,identifier FROM hacsec_hri_event_identifiers ORDER BY event_id,identifier LIMIT 501"),
  db.prepare("SELECT event_id,source_id FROM hacsec_hri_event_sources ORDER BY event_id,source_id LIMIT 501"),
  db.prepare("SELECT id,source_id,content_hash,title,summary FROM hacsec_hri_source_snapshots ORDER BY id LIMIT 501"),
  db.prepare("SELECT source_id,origin_id FROM hacsec_hri_source_dependencies ORDER BY source_id,origin_id LIMIT 501"),
  db.prepare("SELECT revision FROM hacsec_hri_registry_guard WHERE id=1"),
  db.prepare("SELECT event_id,language,post_id,kind FROM hacsec_hri_event_articles ORDER BY event_id,language,post_id LIMIT 501")
 ]);
 const groups=[posts.results,candidates.results,events.results,sources.results,updates.results,facts.results,identifiers.results,links.results,snapshots.results,dependencies.results,registry.results,articleLinks.results];
 const complete=groups.every(g=>g.length<=cap);
 const digest=await sha(JSON.stringify(groups));
 return {complete:complete&&registry.results.length===1,digest,registryRevision:Number(registry.results[0]?.revision??-1),facts:facts.results.slice(0,cap),identifiers:identifiers.results.slice(0,cap),eventSources:links.results.slice(0,cap),snapshots:snapshots.results.slice(0,cap),dependencies:dependencies.results.slice(0,cap),articleLinks:articleLinks.results.slice(0,cap),posts:posts.results.slice(0,cap) as HistoryRow[],candidates:candidates.results.slice(0,cap) as HistoryRow[],events:events.results.slice(0,cap),sources:sources.results.slice(0,cap),updates:updates.results.slice(0,cap)};
}
