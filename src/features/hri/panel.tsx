import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { collectHriFn, getHriFn, reviewHriFn } from "./api";
import { WEIGHTS, type Assessment } from "./engine";
const key=["hacsec-hri"];
export function HriPanel() {
  const qc=useQueryClient();
  const q=useQuery({queryKey:key,queryFn:()=>getHriFn(),retry:false});
  const collect=useMutation({mutationFn:()=>collectHriFn(),onSuccess:()=>qc.invalidateQueries({queryKey:key})});
  const [selected,setSelected]=useState<number|null>(null);
  const [review,setReview]=useState("");
  const save=useMutation({mutationFn:async()=>reviewHriFn({data:{...JSON.parse(review),id:selected}}),onSuccess:()=>qc.invalidateQueries({queryKey:key})});
  function select(id:number,url:string){
    const scores=Object.fromEntries(Object.keys(WEIGHTS).map(k=>[k,{score:0,reason:""}])) as Assessment;
    setSelected(id);
    setReview(JSON.stringify({scores,penalties:[],gate:{verified:false,primarySources:[url],duplicate:false,confidential:false,falseInformation:false,socialOnly:false},decisionReason:"",novelty:"UNCERTAIN",newFacts:"",contentType:"NEWS",secondaryCategories:[],strategicLinks:[],brazilRelevance:"",verificationStatus:"UNVERIFIED",eventAt:null,category:"",facts:"",impact:"",recommendations:""},null,2));
  }
  return <section className="space-y-4 rounded-sm border border-border/40 p-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-xs font-mono tracking-widest text-[#D93700]">HACSEC / HRI 1.0</p><h2 className="text-xl font-serif font-medium">Intelligence Desk</h2><p className="text-sm text-muted-foreground">Review evidence and novelty before publishing.</p></div>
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
    {selected!==null?<div className="space-y-2"><label htmlFor="hri-review" className="text-sm">Review candidate #{selected} — score and justify every dimension, verify primary sources and explain decision.</label><textarea id="hri-review" className="min-h-80 w-full rounded border bg-background p-3 font-mono text-xs" value={review} onChange={e=>setReview(e.target.value)}/><button type="button" disabled={save.isPending} className="border px-3 py-2 text-sm" onClick={()=>save.mutate()}>Save assessment (does not publish)</button>{save.isError?<p role="alert">Invalid or incomplete assessment. Check all fields.</p>:null}{save.data?<p>HRI {save.data.hri} · {save.data.destination}</p>:null}</div>:null}
  </section>;
}
