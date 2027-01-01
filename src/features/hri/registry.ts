import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminMiddleware } from "@/lib/middlewares";
import { editorialHistory } from "./history";
import { normalize } from "./engine";

const eventInput=z.object({
 candidateId:z.number().int().positive(),assessmentId:z.string().uuid(),historyDigest:z.string().regex(/^[a-f0-9]{64}$/),
 eventId:z.string().uuid().nullable(),identityKey:z.string().trim().min(3).max(250).nullable(),
 eventType:z.string().trim().min(3).max(80),primaryEntity:z.string().trim().max(200).nullable(),
 eventAt:z.string().datetime().nullable(),language:z.enum(["pt","en","es"]),primaryPostId:z.number().int().positive().nullable(),
 identifiers:z.array(z.string().trim().min(1).max(80)).max(20),reason:z.string().trim().min(10).max(1000)
});
export const registerHriEventFn=createServerFn({method:"POST"}).middleware([adminMiddleware]).inputValidator(eventInput).handler(async({context,data})=>{
 const db=context.env.DB;
 const h=await editorialHistory(db);
 if(!h.complete||h.digest!==data.historyDigest)throw Error("History changed or incomplete; reload");
 const reviewed=await db.prepare("SELECT c.canonical_url,c.source,c.assessment_json,a.assessment_json AS reviewed_json,a.action FROM hacsec_hri_candidates c JOIN hacsec_hri_v2_assessments a ON a.candidate_id=c.id WHERE c.id=? AND a.id=?").bind(data.candidateId,data.assessmentId).first<{canonical_url:string;source:string;assessment_json:string|null;reviewed_json:string;action:string}>();
 if(!reviewed||reviewed.assessment_json!==reviewed.reviewed_json)throw Error("Assessment is not current");
 const assessment=JSON.parse(reviewed.reviewed_json);
 const existing=await db.prepare("SELECT event_id FROM hacsec_hri_candidate_events WHERE candidate_id=?").bind(data.candidateId).first<{event_id:string}>();
 if(existing)return {eventId:existing.event_id,alreadyRegistered:true};
 const distinct=assessment.identity==="DISTINCT"&&["PUBLISH_P0","PUBLISH_P1","PUBLISH_P2"].includes(reviewed.action);
 const same=assessment.identity==="SAME"&&["MERGE_SOURCE","ENRICH_EXISTING","UPDATE_EXISTING","REVIEW_FOLLOWUP_ARTICLE"].includes(reviewed.action);
 if(!distinct&&!same)throw Error("Assessment does not authorize event registration");
 if(distinct&&(!data.identityKey||data.eventId))throw Error("New event requires reviewed identity key");
 if(same&&!data.eventId)throw Error("Select existing event");
 if(data.primaryPostId!==null){
  const post=await db.prepare("SELECT id FROM posts WHERE id=?").bind(data.primaryPostId).first();
  if(!post)throw Error("CMS post does not exist");
 }
 const eventId=distinct?crypto.randomUUID():data.eventId!;
 const op=crypto.randomUUID();
 const guarded="EXISTS(SELECT 1 FROM hacsec_hri_registry_guard WHERE id=1 AND last_operation=?)";
 const batch=[db.prepare("UPDATE hacsec_hri_registry_guard SET revision=revision+1,last_operation=? WHERE id=1 AND revision=?").bind(op,h.registryRevision)];
 if(distinct)batch.push(db.prepare("INSERT INTO hacsec_hri_events(id,identity_key,event_type,primary_entity,event_at,signature_json) SELECT ?,?,?,?,?,? WHERE "+guarded).bind(eventId,normalize(data.identityKey!),data.eventType,data.primaryEntity,data.eventAt,JSON.stringify({type:data.eventType,entity:data.primaryEntity,eventAt:data.eventAt,identifiers:data.identifiers}),op));
 batch.push(db.prepare("INSERT OR IGNORE INTO hacsec_hri_source_records(canonical_url,source_name) SELECT ?,? WHERE "+guarded).bind(reviewed.canonical_url,reviewed.source,op));
 batch.push(db.prepare("INSERT OR IGNORE INTO hacsec_hri_event_sources(event_id,source_id) SELECT ?,id FROM hacsec_hri_source_records WHERE canonical_url=? AND "+guarded).bind(eventId,reviewed.canonical_url,op));
 for(const identifier of new Set(data.identifiers.map(x=>x.toUpperCase())))batch.push(db.prepare("INSERT OR IGNORE INTO hacsec_hri_event_identifiers(event_id,identifier) SELECT ?,? WHERE "+guarded).bind(eventId,identifier,op));
 if(data.primaryPostId!==null)batch.push(db.prepare("INSERT INTO hacsec_hri_event_articles(event_id,language,post_id,kind) SELECT ?,?,?,'PRIMARY' WHERE "+guarded).bind(eventId,data.language,data.primaryPostId,op));
 batch.push(db.prepare("INSERT INTO hacsec_hri_candidate_events(candidate_id,event_id,assessment_id) SELECT ?,?,? WHERE "+guarded).bind(data.candidateId,eventId,data.assessmentId,op));
 batch.push(db.prepare("INSERT INTO hacsec_hri_registry_audit(operation_id,event_id,candidate_id,reviewer,details_json) SELECT ?,?,?,?,? WHERE "+guarded).bind(op,eventId,data.candidateId,context.session.user.id,JSON.stringify(data),op));
 const [lock]=await db.batch(batch);
 if(!lock.meta.changes)throw Error("Concurrent event resolution. Reload and compare.");
 return {eventId,alreadyRegistered:false};
});
