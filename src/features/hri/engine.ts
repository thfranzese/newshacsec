export const WEIGHTS = {
  strategic: 25, corporate: 15, defensive: 12, evidence: 12,
  freshness: 10, authority: 8, urgency: 6, executive: 5,
  originality: 4, brazil: 3,
} as const;
export type Dimension = keyof typeof WEIGHTS;
export type Assessment = Record<Dimension, { score: number; reason: string }>;
export type Penalty = { points: number; reason: string };
export type Gate = { verified: boolean; primarySources: string[]; duplicate: boolean; confidential: boolean; falseInformation: boolean; socialOnly: boolean };
export function canonicalUrl(value: string): string {
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password || u.port) throw new Error("HTTPS source URL required");
  u.hash = "";
  for (const k of Array.from(u.searchParams.keys())) {
    if (/^(utm_.+|fbclid|gclid|msclkid|mc_cid|mc_eid)$/i.test(k)) u.searchParams.delete(k);
  }
  u.searchParams.sort();
  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, "");
  return u.toString();
}
export function normalize(value: string): string {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const STOP = new Set(["the","a","an","of","to","in","on","for","and","with","is","how","why","de","da","do","das","dos","em","para","e","uma","um","o","a"]);
function words(s: string) { return new Set(normalize(s).split(" ").filter(x => x.length > 2 && !STOP.has(x))); }
export function similarity(a: string,b: string): number {
  const x=words(a), y=words(b); const union=new Set([...x,...y]);
  return union.size ? [...x].filter(v=>y.has(v)).length/union.size : 0;
}
export function eventIds(text: string): string[] {
  return [...new Set((text.match(/\bCVE-\d{4}-\d{4,}\b|\bGHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}\b/gi) ?? []).map(x=>x.toUpperCase()))].sort();
}
export function relation(a: {title:string; summary:string},b:{title:string; summary:string}) {
  const title=similarity(a.title,b.title);
  const body=similarity(a.title+" "+a.summary,b.title+" "+b.summary);
  const ids=eventIds(a.title+" "+a.summary);
  const sameId=eventIds(b.title+" "+b.summary).some(id=>ids.includes(id));
  if (normalize(a.title)===normalize(b.title) && normalize(a.summary)===normalize(b.summary)) return {kind:"EXACT",score:1};
  if (title>=0.82 || body>=0.78 || (sameId && (title>=0.35 || body>=0.35))) return {kind:"RELATED_REVIEW",score:Math.max(title,body)};
  if (sameId || title>=0.55 || body>=0.55) return {kind:"POSSIBLE_UPDATE",score:Math.max(title,body)};
  return {kind:"DISTINCT",score:Math.max(title,body)};
}
export function evaluate(scores: Assessment, penalties: Penalty[], gate: Gate) {
  let raw=0;
  for (const k of Object.keys(WEIGHTS) as Dimension[]) {
    const item=scores[k];
    if (!item || !Number.isFinite(item.score)||item.score<0||item.score>100||!item.reason.trim()) throw new Error("Invalid score or missing justification: "+k);
    raw+=item.score*WEIGHTS[k]/100;
  }
  const penalty=penalties.reduce((sum,p)=>{
    if (!Number.isFinite(p.points)||p.points<0||p.points>100||!p.reason.trim()) throw new Error("Invalid penalty");
    return sum+p.points;
  },0);
  const hri=Math.round(Math.max(0,Math.min(100,raw-penalty))*100)/100;
  const blocked=gate.duplicate||gate.confidential||gate.falseInformation||gate.socialOnly;
  const verified=gate.verified&&gate.primarySources.length>0&&gate.primarySources.every(x=>{try{canonicalUrl(x);return true;}catch{return false;}})&&scores.evidence.score>=70;
  const priority=hri>=90?"MAXIMUM":hri>=80?"PRIORITY":hri>=70?"REGULAR":hri>=60?"REVIEW":hri>=45?"MONITOR":"DISCARD";
  return {raw:Math.round(raw*100)/100,penalty,hri,priority,destination:blocked?"BLOCKED":!verified?"EVIDENCE_REVIEW":hri>=70?"READY_FOR_EDITOR":priority,verified,blocked};
}
const TOPICS: Record<string, RegExp> = {
  "Exposure validation": /continuous offensive validation|adversarial exposure validation|penetration test|pentest|ctem|breach and attack simulation|attack surface|security control|remediation|exposure management|ptaas/i,
  "Application & API": /api security|application security|web application|authentication|authorization|owasp|software supply chain/i,
  "Cloud & infrastructure": /cloud security|cloud infrastructure|kubernetes|workload identity|zero trust|network security|iam|container security/i,
  "AI security": /ai security|llm|prompt injection|agent security|model security|ai agent/i,
  "Threat intelligence": /ransomware|threat intelligence|malware|incident response|cyber attack|cyberattack|phishing/i,
  "Vulnerability management": /vulnerabilit|cve-\d|security patch|security advisory|security update/i,
};
export function topics(text:string):string[] { return Object.entries(TOPICS).filter(([,v])=>v.test(text)).map(([k])=>k); }
export function freshness(date:string|null,now=Date.now()):number|null {
  if (!date) return null; const age=(now-Date.parse(date))/86400000;
  if(!Number.isFinite(age)||age< -1) return null;
  return age<=2?100:age<=7?85:age<=14?65:age<=30?40:15;
}
