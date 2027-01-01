import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminMiddleware } from "@/lib/middlewares";
import { evaluate, WEIGHTS } from "./engine";
import { editorialHistory } from "./history";
import { decide, noveltyRate, weighted, WEIGHTS_V2 } from "./policy-v2.js";
const note=z.object({score:z.number().min(0).max(100).nullable(),reason:z.string().trim().min(3).max(500)});
const notes=(weights:Record<string,number>)=>z.object(Object.fromEntries(Object.keys(weights).map(k=>[k,note])));
export const getHriHistoryFn=createServerFn().middleware([adminMiddleware]).handler(({context})=>editorialHistory(context.env.DB));
const schema=z.object({
 candidateId:z.number().int().positive(),historyDigest:z.string().regex(/^[a-f0-9]{64}$/),historyReviewed:z.boolean(),
 hri:notes(WEIGHTS),hdi:notes(WEIGHTS_V2.HDI),hni:notes(WEIGHTS_V2.HNI),hei:notes(WEIGHTS_V2.HEI),htr:notes(WEIGHTS_V2.HTR),
 penalties:z.array(z.object({points:z.number().min(0).max(100),reason:z.string().trim().min(3)})).max(10),
 facts:z.array(z.object({key:z.string().trim().min(1).max(200),weight:z.number().int().min(0).max(10),confirmed:z.boolean(),isNew:z.boolean()})).max(100),
 sources:z.array(z.string().url()).max(20),identity:z.enum(["SAME","DISTINCT","UNCERTAIN"]),matchingComplete:z.boolean(),
 verified:z.boolean(),evidenceSufficient:z.boolean(),materialNewFact:z.boolean(),critical:z.boolean(),independentAngle:z.boolean(),
 prohibited:z.boolean(),conflict:z.boolean(),humanReview:z.boolean(),reason:z.string().trim().min(10).max(3000)
});
export const reviewHriV2Fn=createServerFn({method:"POST"}).middleware([adminMiddleware]).inputValidator(schema).handler(async({context,data})=>{
 const db=context.env.DB;
 const candidate=await db.prepare("SELECT id,dedup_status,status,assessment_json FROM hacsec_hri_candidates WHERE id=?").bind(data.candidateId).first<{id:number;dedup_status:string;status:string;assessment_json:string|null}>();
 if(!candidate)throw Error("Candidate not found");
 const history=await editorialHistory(db);
 if(history.digest!==data.historyDigest)throw Error("History changed. Reload and compare again.");
 const hriNotes=Object.fromEntries(Object.entries(data.hri).map(([k,v])=>{if(v.score===null)throw Error("HRI needs all dimensions");return [k,{score:v.score,reason:v.reason}];})) as Parameters<typeof evaluate>[0];
 const hri=evaluate(hriNotes,data.penalties,{verified:data.verified,primarySources:data.sources,duplicate:false,confidential:data.prohibited,falseInformation:false,socialOnly:false});
 const hdi=weighted(WEIGHTS_V2.HDI,data.hdi),hni=weighted(WEIGHTS_V2.HNI,data.hni),hei=weighted(WEIGHTS_V2.HEI,data.hei),htr=weighted(WEIGHTS_V2.HTR,data.htr);
 const nfr=noveltyRate(data.facts);
 const material=data.materialNewFact&&data.facts.some(f=>f.confirmed&&f.isNew&&f.weight>=7);
 const result=decide({hri:hri.hri,hdi:hdi.score,hni:hni.score,hei:hei.score,htr:htr.score,hdiCoverage:hdi.coverage,hniCoverage:hni.coverage,heiCoverage:hei.coverage,htrCoverage:htr.coverage,historyComplete:history.complete&&data.historyReviewed,matchingComplete:data.matchingComplete,identity:data.identity,verified:hri.verified,evidenceSufficient:data.evidenceSufficient,materialNewFact:material,critical:data.critical&&material,independentAngle:data.independentAngle,prohibited:data.prohibited,conflict:data.conflict||data.materialNewFact&&!material,exactDuplicate:candidate.dedup_status==="EXACT",humanReview:data.humanReview});
 const id=crypto.randomUUID(),reviewer=context.session.user.id;
 const record=JSON.stringify({version:"2.0.0",assessmentId:id,...data,historyComplete:history.complete,metrics:{hri,hdi,hni,hei,htr,nfr},decision:result,reviewer});
 const [saved]=await db.batch([
  db.prepare("UPDATE hacsec_hri_candidates SET status=?,hri=?,assessment_json=?,reviewer=?,reviewed_at=unixepoch() WHERE id=? AND status=? AND assessment_json IS ?").bind(result.action,hri.hri,record,reviewer,candidate.id,candidate.status,candidate.assessment_json),
  db.prepare("INSERT INTO hacsec_hri_v2_assessments(id,candidate_id,reviewer,history_digest,assessment_json,action,hri,hdi,hni,hei,htr,hpi) SELECT ?,id,?,?,?,?,?,?,?,?,?,? FROM hacsec_hri_candidates WHERE id=? AND assessment_json=?").bind(id,reviewer,history.digest,record,result.action,hri.hri,hdi.score,hni.score,hei.score,htr.score,result.hpi,candidate.id,record)
 ]);
 if(!saved.meta.changes)throw Error("Concurrent assessment");
 return {id,...result,hri:hri.hri,hdi:hdi.score,hni:hni.score,hei:hei.score,htr:htr.score,nfr};
});
