// Pure deterministic editorial policy. No network, model, or publication side effects.
export const WEIGHTS_V2 = {
  "HDI": {
    "facts": 30,
    "entities": 20,
    "semantic": 20,
    "temporal": 10,
    "title": 8,
    "identifiers": 7,
    "lexical": 5
  },
  "HNI": {
    "newFacts": 30,
    "impact": 20,
    "developments": 15,
    "evidence": 15,
    "defense": 10,
    "strategy": 5,
    "entities": 5
  },
  "HEI": {
    "primary": 35,
    "independent": 20,
    "traceability": 20,
    "competence": 15,
    "chronology": 10
  },
  "HTR": {
    "recent": 40,
    "angle": 25,
    "frequency": 20,
    "conclusions": 15
  }
};
export function weighted(weights,notes){
 let total=0,coverage=0;
 for(const [key,w] of Object.entries(weights)){
  const n=notes[key]; if(!n||typeof n.reason!=="string"||!n.reason.trim())throw Error("Missing justification: "+key);
  if(n.score===null)continue;
  if(!Number.isFinite(n.score)||n.score<0||n.score>100)throw Error("Invalid score: "+key);
  coverage+=w;total+=w*n.score;
 }
 return {score:coverage?Math.round(total/coverage*100)/100:null,coverage};
}
export function noveltyRate(facts){
 const seen=new Map();
 for(const f of facts){
  if(!f.key.trim()||!Number.isInteger(f.weight)||f.weight<0||f.weight>10)throw Error("Invalid fact");
  const prior=seen.get(f.key);
  if(prior&&(prior.weight!==f.weight||prior.confirmed!==f.confirmed||prior.isNew!==f.isNew))throw Error("Conflicting fact assessment");
  seen.set(f.key,f);
 }
 let total=0,fresh=0;for(const f of seen.values()){total+=f.weight;if(f.confirmed&&f.isNew)fresh+=f.weight;}
 return total?Math.round(10000*fresh/total)/100:0;
}
export function decide(m){
 const values=[m.hri,m.hdi,m.hni,m.hei,m.htr];
 if(values.some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>100)))throw Error("Invalid indices");
 const hpi=m.hri===null||m.hni===null||m.hei===null?null:Math.round((m.hri*.6+m.hni*.25+m.hei*.15)*100)/100;
 const result=(action,reason)=>({action,reason,hpi,publish:false});
 if(m.prohibited)return result("REJECT","Prohibited editorial content");
 if(m.conflict)return result("REVIEW_CONTRADICTION","Conflicting material evidence");
 if(!m.historyComplete||!m.matchingComplete||m.hdi===null||m.hdiCoverage<80)return result("REVIEW_MATCHING","Incomplete historical or matching evidence");
 if(m.exactDuplicate)return m.materialNewFact?result("REVIEW_CONTRADICTION","Exact duplicate conflicts with asserted novelty"):result("MERGE_SOURCE","Exact content already registered");
 if(!m.verified||!m.evidenceSufficient||m.hei===null||m.hei<75||m.heiCoverage!==100)return result("HOLD_VERIFICATION","Insufficient verified evidence");
 if(m.humanReview)return result("HUMAN_REVIEW","Mandatory editorial review");
 if(m.identity==="UNCERTAIN"||(m.identity==="DISTINCT"&&m.hdi>=85))return result("REVIEW_EVENT_IDENTITY","Event identity requires review");
 if(m.hni===null||m.hniCoverage!==100)return result("REVIEW_ORIGINALITY","Incomplete novelty assessment");
 if(m.identity==="SAME"){
  if(m.hni>=65&&m.materialNewFact&&m.independentAngle&&m.hri>=80&&hpi>=80)return result("REVIEW_FOLLOWUP_ARTICLE","Substantial independent development");
  if(m.materialNewFact||m.critical||m.hni>=45)return result("UPDATE_EXISTING","Material information added");
  if(m.hni>=25)return result("ENRICH_EXISTING","Complementary information");
  return result("MERGE_SOURCE","Same event without material novelty");
 }
 if(m.identity!=="DISTINCT")return result("REVIEW_EVENT_IDENTITY","Identity unknown");
 if(m.hri<45)return result("ARCHIVE","Low strategic relevance");
 if(m.hri<60)return result("MONITOR_ONLY","Internal intelligence only");
 if(m.htr===null||m.htrCoverage!==100)return result("EDITORIAL_REVIEW","Topic repetition not assessed");
 if(m.htr>=90&&!m.critical&&!m.materialNewFact&&!m.independentAngle)return result("HOLD_TOPIC_SATURATION","Repetitive editorial angle");
 if(m.hni<45)return result("REVIEW_ORIGINALITY","Insufficient novelty");
 if(hpi>=90&&m.hri>=90)return result("PUBLISH_P0","Eligible for editor approval");
 if(hpi>=80&&m.hri>=80)return result("PUBLISH_P1","Eligible for editor approval");
 if(hpi>=70&&m.hri>=70)return result("PUBLISH_P2","Eligible for editor approval");
 return result("EDITORIAL_REVIEW","Manual editorial assessment");
}
