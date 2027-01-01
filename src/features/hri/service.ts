import { DOMParser } from "linkedom";
import { canonicalUrl, freshness, normalize, relation, topics } from "./engine";
const SOURCES = [
  { name:"Cloudflare Blog", url:"https://blog.cloudflare.com/rss/", host:"blog.cloudflare.com" },
  { name:"Google Security Blog", url:"https://security.googleblog.com/feeds/posts/default?alt=rss", host:"security.googleblog.com" },
] as const;
type Candidate={id:number;title:string;summary:string;canonical_url:string;content_hash:string;status:string};
const text=(s:string)=>s.replace(/\s+/g," ").trim();
async function hash(s:string) { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join(""); }
function date(s:string):string|null {const n=Date.parse(s);return Number.isFinite(n)?new Date(n).toISOString():null;}
async function readLimited(res:Response) {
  const reader=res.body?.getReader();if(!reader)throw new Error("Empty feed");
  const decoder=new TextDecoder();let size=0,out="";
  try {for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>512000)throw new Error("Feed exceeds 512 KB");out+=decoder.decode(r.value,{stream:true});}return out+decoder.decode();}
  finally {await reader.cancel().catch(()=>undefined);}
}
export async function collect(db:D1Database) {
  // One intake run per four-hour UTC slot, shared between cron and manual actions.
  const slot=Math.floor(Date.now()/14400000);
  const lock=await db.prepare("INSERT OR IGNORE INTO hacsec_hri_runs(slot) VALUES (?)").bind(slot).run();
  if(!lock.meta.changes)return {skipped:true,reason:"Collection already started in this UTC slot"};
  const m={scanned:0,accepted:0,duplicates:0,related:0,updates:0,irrelevant:0,errors:[] as string[]};
  try {
    const recent=(await db.prepare("SELECT id,title,summary,canonical_url,content_hash,status FROM hacsec_hri_candidates ORDER BY created_at DESC LIMIT 200").all<Candidate>()).results;
    const posts=(await db.prepare("SELECT id,title,COALESCE(summary,'') AS summary FROM posts ORDER BY updated_at DESC LIMIT 200").all<{id:number;title:string;summary:string}>()).results;
    for(const source of SOURCES) {
      try {
        const res=await fetch(source.url,{redirect:"error",signal:AbortSignal.timeout(10000),headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml"}});
        if(!res.ok)throw new Error("HTTP "+res.status);
        const xml=await readLimited(res);
        if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error("Unsupported XML declaration");
        const doc=new DOMParser().parseFromString(xml,"text/xml");
        const items=Array.from(doc.querySelectorAll("item,entry"));
        if(!items.length)throw new Error("No RSS/Atom entries");
        for(const item of items.slice(0,10)) {
          m.scanned++;
          try {
            const get=(key:string)=>item.querySelector(key)?.textContent??"";
            const title=text(get("title")).slice(0,300);
            const summary=text(new DOMParser().parseFromString("<html><body>"+(get("description")||get("summary")).slice(0,20000)+"</body></html>","text/html").body.textContent??"").slice(0,1500);
            const url=canonicalUrl(item.querySelector('link[rel="alternate"]')?.getAttribute("href")||get("link")||item.querySelector("link")?.getAttribute("href")||"");
            if(!title||new URL(url).hostname!==source.host)throw new Error("Unexpected source URL");
            const published=date(get("pubDate")||get("published")); const updated=date(get("updated"));
            const matched=topics(title+" "+summary);
            if(!matched.length){m.irrelevant++;continue;}
            const digest=await hash(normalize(title)+"\n"+normalize(summary));
            await db.batch([
              db.prepare("INSERT OR IGNORE INTO hacsec_hri_source_records(canonical_url,source_name) VALUES(?,?)").bind(url,source.name),
              db.prepare("INSERT OR IGNORE INTO hacsec_hri_source_snapshots(source_id,content_hash,title,summary,published_at,source_updated_at) SELECT id,?,?,?,?,? FROM hacsec_hri_source_records WHERE canonical_url=?").bind(digest,title,summary,published,updated,url)
            ]);
            const prior=await db.prepare("SELECT id,content_hash FROM hacsec_hri_candidates WHERE canonical_url=?").bind(url).first<{id:number;content_hash:string}>();
            if(prior){
              if(prior.content_hash===digest){m.duplicates++;continue;}
              const change=await db.prepare("INSERT OR IGNORE INTO hacsec_hri_updates(candidate_id,content_hash,title,summary,published_at) VALUES(?,?,?,?,?)").bind(prior.id,digest,title,summary,published).run();
              if(change.meta.changes)m.updates++;else m.duplicates++;
              continue;
            }
            // Source attribution links in the existing CMS, plus bounded historical title/summary comparison.
            const existing=await db.prepare("SELECT id FROM posts WHERE instr(COALESCE(content_json,''),?)>0 LIMIT 1").bind(url).first<{id:number}>();
            const exact=await db.prepare("SELECT id FROM hacsec_hri_candidates WHERE content_hash=?").bind(digest).first<{id:number}>();
            if(exact){m.duplicates++;continue;}
            let kind=existing?"RELATED_REVIEW":"DISTINCT", ref=existing?"post:"+existing.id:null;
            for(const [prefix,list] of [["candidate",recent],["post",posts]] as const) {
              for(const p of list){const rel=relation({title,summary},p);
                if(rel.kind==="EXACT"){kind="EXACT";ref=prefix+":"+p.id;break;}
                if(kind==="DISTINCT"&&rel.kind!=="DISTINCT"){kind=rel.kind;ref=prefix+":"+p.id;}
              }
              if(kind==="EXACT")break;
            }
            if(kind==="EXACT"){m.duplicates++;continue;}
            const result=await db.prepare("INSERT OR IGNORE INTO hacsec_hri_candidates(canonical_url,content_hash,title,summary,source,author,published_at,source_updated_at,topics_json,dedup_status,related_ref,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(url,digest,title,summary,source.name,text(get("author")||get("creator")).slice(0,200)||null,published,updated,JSON.stringify(matched),kind,ref,kind==="DISTINCT"?"PENDING":"RELATED_REVIEW").run();
            if(result.meta.changes){m.accepted++;if(kind!=="DISTINCT")m.related++;recent.unshift({id:Number(result.meta.last_row_id),title,summary,canonical_url:url,content_hash:digest,status:"PENDING"});if(recent.length>200)recent.pop();}else m.duplicates++;
          } catch(error){m.errors.push(source.name+": "+(error instanceof Error?error.message:"Invalid entry").slice(0,180));}
        }
      }catch(error){m.errors.push(source.name+": "+(error instanceof Error?error.message:"Feed unavailable").slice(0,180));}
    }
    return m;
  }finally{await db.prepare("UPDATE hacsec_hri_runs SET finished_at=unixepoch(),scanned=?,accepted=?,duplicates=?,related=?,updates=?,irrelevant=?,errors_json=? WHERE slot=?").bind(m.scanned,m.accepted,m.duplicates,m.related,m.updates,m.irrelevant,JSON.stringify(m.errors),slot).run();}
}
export async function overview(db:D1Database) {
  const [runs,rows,totals,updates]=await Promise.all([
    db.prepare("SELECT * FROM hacsec_hri_runs ORDER BY slot DESC LIMIT 10").all<{scanned:number;accepted:number;duplicates:number;related:number;updates:number;irrelevant:number;errors_json:string;finished_at:number|null}>(),
    db.prepare("SELECT id,title,summary,source,canonical_url,published_at,topics_json,dedup_status,related_ref,status,hri FROM hacsec_hri_candidates ORDER BY created_at DESC LIMIT 50").all<{id:number;title:string;summary:string;source:string;canonical_url:string;published_at:string|null;topics_json:string;dedup_status:string;related_ref:string|null;status:string;hri:number|null}>(),
    db.prepare("SELECT status,COUNT(*) AS count,AVG(hri) AS avg_hri FROM hacsec_hri_candidates GROUP BY status").all<{status:string;count:number;avg_hri:number|null}>(),
    db.prepare("SELECT COUNT(*) AS count FROM hacsec_hri_updates WHERE status='PENDING'").first<{count:number}>()
  ]);
  const completed=runs.results.filter(r=>r.finished_at!==null);
  const totals10=completed.reduce((a,r)=>({scanned:a.scanned+r.scanned,duplicates:a.duplicates+r.duplicates,accepted:a.accepted+r.accepted,related:a.related+r.related,updates:a.updates+r.updates}),{scanned:0,duplicates:0,accepted:0,related:0,updates:0});
  const percent=(n:number,d:number)=>d?Math.round(1000*n/d)/10:null;
  const metrics={...totals10,duplicateRate:percent(totals10.duplicates,totals10.scanned),relatedRate:percent(totals10.related,totals10.accepted),acceptanceRate:percent(totals10.accepted,totals10.scanned)};
  const triaged=rows.results.map(r=>{const matching=JSON.parse(r.topics_json) as string[];const fresh=freshness(r.published_at);return {...r,triage:Math.min(100,matching.length*15+((fresh??0)*0.4)),freshness:fresh};}).sort((a,b)=>Number(a.status!=="PENDING"&&a.status!=="RELATED_REVIEW")-Number(b.status!=="PENDING"&&b.status!=="RELATED_REVIEW")||b.triage-a.triage);
  return {runs:runs.results,rows:triaged,totals:totals.results,pendingUpdates:updates?.count??0,metrics};
}
