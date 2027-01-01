import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminMiddleware } from "@/lib/middlewares";
import { evaluate, type Assessment, WEIGHTS } from "./engine";
import { collect, overview } from "./service";
export const getHriFn=createServerFn().middleware([adminMiddleware]).handler(({context})=>overview(context.env.DB));
export const collectHriFn=createServerFn({method:"POST"}).middleware([adminMiddleware]).handler(({context})=>collect(context.env.DB));
const note=z.object({score:z.number().min(0).max(100),reason:z.string().trim().min(3).max(500)});
const assessment=z.object(Object.fromEntries(Object.keys(WEIGHTS).map(k=>[k,note])) as Record<keyof typeof WEIGHTS,typeof note>);
const gate=z.object({verified:z.boolean(),primarySources:z.array(z.string().url()).max(10),duplicate:z.boolean(),confidential:z.boolean(),falseInformation:z.boolean(),socialOnly:z.boolean()});
export const reviewHriFn=createServerFn({method:"POST"}).middleware([adminMiddleware]).inputValidator(z.object({id:z.number().int().positive(),scores:assessment,penalties:z.array(z.object({points:z.number().min(0).max(100),reason:z.string().trim().min(3).max(500)})).max(10),gate,decisionReason:z.string().trim().min(10).max(1000),novelty:z.enum(["DISTINCT","MATERIAL_UPDATE","DUPLICATE","UNCERTAIN"]),newFacts:z.string().trim().max(3000),contentType:z.enum(["NEWS","RESEARCH","ALERT","OPINION","ADVERTISEMENT","REPORT","ANNOUNCEMENT"]),secondaryCategories:z.array(z.string().trim().max(100)).max(10),strategicLinks:z.array(z.string().trim().max(200)).min(1).max(10),brazilRelevance:z.string().trim().min(3).max(1000),verificationStatus:z.enum(["CONFIRMED","PARTIAL","UNVERIFIED"]),eventAt:z.string().datetime().nullable(),category:z.string().trim().min(3).max(100),facts:z.string().trim().min(10).max(3000),impact:z.string().trim().min(10).max(2000),recommendations:z.string().trim().min(10).max(2000)})).handler(async({context,data})=>{
  const row=await context.env.DB.prepare("SELECT dedup_status,status FROM hacsec_hri_candidates WHERE id=?").bind(data.id).first<{dedup_status:string;status:string}>();
  if(!row)throw new Error("Candidate not found");
  if(row.dedup_status==="EXACT")throw new Error("Exact duplicate");
  if (data.novelty==="MATERIAL_UPDATE" && data.newFacts.length<10) throw new Error("Describe materially new facts");
  if(row.dedup_status!=="DISTINCT" && data.novelty==="DISTINCT" && data.newFacts.length<10) throw new Error("Explain why the related event is distinct");
  const effectiveGate={...data.gate,duplicate:data.gate.duplicate||data.novelty==="DUPLICATE",verified:data.gate.verified&&data.verificationStatus==="CONFIRMED"&&data.novelty!=="UNCERTAIN"&&data.contentType!=="ADVERTISEMENT"};
  const result=evaluate(data.scores as Assessment,data.penalties,effectiveGate);
  const record={version:"HRI-1.0",reviewId:crypto.randomUUID(),...data,effectiveGate,...result,reviewer:context.session.user.id,reviewedAt:new Date().toISOString()};
  const serialized=JSON.stringify(record);
  const [saved]=await context.env.DB.batch([
    context.env.DB.prepare("UPDATE hacsec_hri_candidates SET assessment_json=?,hri=?,reviewer=?,reviewed_at=unixepoch(),event_at=?,status=? WHERE id=? AND status=?").bind(serialized,result.hri,context.session.user.id,data.eventAt,result.destination,data.id,row.status),
    context.env.DB.prepare("INSERT INTO hacsec_hri_reviews(id,candidate_id,reviewer,assessment_json) SELECT ?,id,?,? FROM hacsec_hri_candidates WHERE id=? AND assessment_json=?").bind(record.reviewId,context.session.user.id,serialized,data.id,serialized)
  ]);
  if(!saved.meta.changes)throw new Error("Concurrent review: reload");
  return result;
});
