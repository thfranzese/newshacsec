import { describe, expect, it } from "vitest";
import { canonicalUrl, evaluate, freshness, relation, similarity, topics, WEIGHTS, type Assessment } from "./engine";
const scores = Object.fromEntries(Object.keys(WEIGHTS).map(k=>[k,{score:90,reason:"Reviewed source"}])) as Assessment;
const gate={verified:true,primarySources:["https://example.org/report"],duplicate:false,confidential:false,falseInformation:false,socialOnly:false};
describe("HRI deterministic policy",()=>{
  it("weights total 100",()=>expect(Object.values(WEIGHTS).reduce((a,b)=>a+b,0)).toBe(100));
  it("computes raw and penalty",()=>expect(evaluate(scores,[{points:7,reason:"Limited novelty"}],gate)).toMatchObject({raw:90,hri:83,priority:"PRIORITY",destination:"READY_FOR_EDITOR"}));
  it("does not authorize unsupported high scores",()=>expect(evaluate(scores,[],{...gate,verified:false}).destination).toBe("EVIDENCE_REVIEW"));
  it("blocks duplicates regardless of score",()=>expect(evaluate(scores,[],{...gate,duplicate:true}).destination).toBe("BLOCKED"));
  it("blocks social-only, confidential or false claims",()=>{for(const key of ["socialOnly","confidential","falseInformation"] as const)expect(evaluate(scores,[],{...gate,[key]:true}).destination).toBe("BLOCKED");});
  it("requires justified scores",()=>expect(()=>evaluate({...scores,evidence:{score:101,reason:""}},[],gate)).toThrow());
  it("normalizes only known tracking fields",()=>expect(canonicalUrl("https://example.org/news/?utm_source=x&version=2#top")).toBe("https://example.org/news?version=2"));
  it("rejects unsafe schemes",()=>expect(()=>canonicalUrl("http://example.org/news")).toThrow());
  it("finds exact and related items",()=>{expect(relation({title:"Vendor patch",summary:"Security update"},{title:"Vendor patch",summary:"Security update"}).kind).toBe("EXACT");expect(relation({title:"Vendor fixes CVE-2026-1234",summary:"patch for service"},{title:"New CVE-2026-1234 warning",summary:"patch for service"}).kind).not.toBe("DISTINCT");});
  it("does not collapse an identifier alone into exact duplicate",()=>expect(relation({title:"CVE-2026-1234 disclosure",summary:"vendor advisory"},{title:"CVE-2026-1234 remediation evidence",summary:"patch verified"}).kind).not.toBe("EXACT"));
  it("handles unknown dates and unrelated content",()=>{expect(freshness(null)).toBeNull();expect(similarity("alpha beta","gamma delta")).toBe(0);expect(topics("football results")).toEqual([]);});
});
