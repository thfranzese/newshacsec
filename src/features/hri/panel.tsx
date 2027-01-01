import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { collectHriFn, getHriFn } from "./api";
import { WEIGHTS } from "./engine";
import { WEIGHTS_V2 } from "./policy-v2.js";
import { registerHriEventFn } from "./registry";
import { getHriHistoryFn, reviewHriV2Fn } from "./api-v2";
const key=["hacsec-hri"];
export function HriPanel() {
  const qc=useQueryClient();
  const q=useQuery({queryKey:key,queryFn:()=>getHriFn(),retry:false});
  const collect=useMutation({mutationFn:()=>collectHriFn(),onSuccess:()=>qc.invalidateQueries({queryKey:key})});
  const [selected,setSelected]=useState<number|null>(null);
  const [review,setReview]=useState("");
  const [eventDraft,setEventDraft]=useState("");
  const history=useQuery({queryKey:["hri-history",selected],queryFn:()=>getHriHistoryFn(),enabled:selected!==null,retry:false});
  const save=useMutation({mutationFn:async()=>reviewHriV2Fn({data:{...JSON.parse(review),candidateId:selected,historyDigest:history.data?.digest}}),onSuccess:()=>{qc.invalidateQueries({queryKey:key});qc.invalidateQueries({queryKey:["hri-history"]});}});
  const register=useMutation({mutationFn:async()=>registerHriEventFn({data:{...JSON.parse(eventDraft),candidateId:selected,assessmentId:save.data?.id,historyDigest:history.data?.digest}}),onSuccess:()=>qc.invalidateQueries({queryKey:["hri-history"]})});
  function select(id:number,url:string){
    const notes=(weights:Record<string,number>)=>Object.fromEntries(Object.keys(weights).map(k=>[k,{score:null,reason:""}]));
    setSelected(id);
    save.reset(); register.reset();
    setEventDraft(JSON.stringify({eventId:null,identityKey:null,eventType:"security_news",primaryEntity:null,eventAt:null,language:"en",primaryPostId:null,identifiers:[],reason:""},null,2));
    setReview(JSON.stringify({hri:notes(WEIGHTS),hdi:notes(WEIGHTS_V2.HDI),hni:notes(WEIGHTS_V2.HNI),hei:notes(WEIGHTS_V2.HEI),htr:notes(WEIGHTS_V2.HTR),penalties:[],facts:[],sources:[url],historyReviewed:false,matchingComplete:false,identity:"UNCERTAIN",verified:false,evidenceSufficient:false,materialNewFact:false,critical:false,independentAngle:false,prohibited:false,conflict:false,humanReview:true,reason:""},null,2));
  }
  return <section className="space-y-4 rounded-sm border border-border/40 p-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-xs font-mono tracking-widest text-[#D93700]">HACSEC / HRI 2.0</p><h2 className="text-xl font-serif font-medium">Intelligence Desk</h2><p className="text-sm text-muted-foreground">Review evidence and novelty before publishing.</p></div>
      <button type="button" disabled={collect.isPending||q.isError} onClick={()=>collect.mutate()} className="border px-3 py-2 text-sm disabled:opacity-50">Collect sources</button>
    </header>
    {q.isError?<p role="alert">Intelligence storage unavailable. Apply and validate the HRI schema before enabling collection.</p>:null}
    {collect.isError?<p role="alert">Collection failed. Check source and database configuration.</p>:null}
    {collect.data?<p className="text-xs font-mono">{JSON.stringify(collect.data)}</p>:null}
    {q.data?<><div className="grid gap-3 sm:grid-cols-3">
      {q.data.totals.map(x=><div key={x.status} className="border p-3"><p className="text-xs text-muted-foreground">{x.status}</p><p className="text-xl">{x.count}</p></div>)}
      <div className="border p-3"><p className="text-xs">Pending source revisions</p><p className="text-xl">{q.data.pendingUpdates}</p></div>
    </div>
    <p className="text-xs font-mono text-muted-foreground">Last 10 completed runs: {q.data.metrics.scanned} scanned · duplicates {q.data.metrics.duplicateRate??"—"}% · related {q.data.metrics.relatedRate??"—"}% · accepted {q.data.metrics.acceptanceRate??"—"}%. Triage is provisional; HRI requires review.</p>
    <div className="max-h-96 overflow-auto divide-y">{q.data.rows.map(r=><div key={r.id} className="py-3"><div className="flex justify-between gap-2"><a href={r.canonical_url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{r.title}</a><button type="button" className="text-xs underline" onClick={()=>select(r.id,r.canonical_url)}>Review</button></div><p className="text-xs text-muted-foreground">{r.source} · {r.status} · {r.dedup_status} {r.related_ref??""} · Triage {Math.round(r.triage)}/100 · HRI {r.hri??"pending"}</p></div>)}</div>
    <details><summary className="cursor-pointer text-sm">Collection logs</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(q.data.runs,null,2)}</pre></details>
    </>:null}
    {selected!==null?<div className="space-y-2"><details><summary>Historical comparison (all statuses; max 500 per group)</summary><pre className="max-h-80 overflow-auto text-xs whitespace-pre-wrap">{history.data?JSON.stringify(history.data,null,2):"Loading or unavailable"}</pre></details><label htmlFor="hri-review" className="text-sm">Review candidate #{selected} — score and justify every dimension, verify primary sources and explain decision.</label><textarea id="hri-review" className="min-h-80 w-full rounded border bg-background p-3 font-mono text-xs" value={review} onChange={e=>setReview(e.target.value)}/><button type="button" disabled={save.isPending||!history.data} className="border px-3 py-2 text-sm" onClick={()=>save.mutate()}>Save assessment (does not publish)</button>{save.isError?<p role="alert">Invalid or incomplete assessment. Check all fields.</p>:null}{save.data?<p>HRI {save.data.hri} · HDI {save.data.hdi??"—"} · HNI {save.data.hni??"—"} · HEI {save.data.hei??"—"} · HTR {save.data.htr??"—"} · HPI {save.data.hpi??"—"} · {save.data.action}</p>:null}
    {save.data && /^(PUBLISH_P[012]|MERGE_SOURCE|ENRICH_EXISTING|UPDATE_EXISTING|REVIEW_FOLLOWUP_ARTICLE)$/.test(save.data.action) && <details className="border p-3">
      <summary>Register event or associate source (does not publish)</summary>
      <p className="text-xs text-muted-foreground">Use an existing event UUID or a distinct reviewed identity key. Link a CMS post only after verifying its identity. Reload history if it changed.</p>
      <textarea aria-label="Event registration" className="min-h-56 w-full border bg-background p-2 font-mono text-xs" value={eventDraft} onChange={e=>setEventDraft(e.target.value)}/>
      <button type="button" disabled={register.isPending||history.isFetching||!history.data?.complete} className="border px-3 py-2 text-sm" onClick={()=>register.mutate()}>Register reviewed event</button>
      {register.isError && <p role="alert">Registration blocked. Verify identity, current assessment and history.</p>}
      {register.data && <p>Event: {register.data.eventId}</p>}
    </details>}
    </div>:null}
  </section>;
}
