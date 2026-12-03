import compiled from './compiled-knowledge-data.mjs';
export { compiled };

const ASSERTED_FACTUALITY=new Set(['asserted','actual']);
const POSITIVE_POLARITY=new Set(['positive','affirmative']);
function eventCompatible(a,b){return a.event_id==null||b.event_id==null||a.event_id===b.event_id;}
function validAssertion(f){
 if(f.status!=='asserted')return false;
 if(f.polarity!=null&&!POSITIVE_POLARITY.has(String(f.polarity).toLowerCase()))return false;
 if(f.factuality!=null&&!ASSERTED_FACTUALITY.has(String(f.factuality).toLowerCase()))return false;
 if(f.modality!=null&&!['actual','asserted','none'].includes(String(f.modality).toLowerCase()))return false;
 return true;
}
function evidence(facts,condition){
 const [type,value]=condition;const matches=facts.filter(f=>f.type===type&&f.value===value);
 if(!matches.length)return {ok:false,reason:`missing ${type}=${value}`,facts:[]};
 const asserted=matches.filter(validAssertion);if(!asserted.length)return {ok:false,reason:`no asserted positive evidence for ${type}=${value}`,facts:[]};
 const invalid=matches.filter(f=>!validAssertion(f));
 if(invalid.some(bad=>asserted.some(good=>eventCompatible(good,bad))))return {ok:false,reason:`non-asserted or non-positive matching evidence for ${type}=${value}`,facts:[]};
 if(facts.some(f=>Array.isArray(f.opposes)&&f.opposes.some(x=>x[0]===type&&x[1]===value)&&eventCompatible(f,asserted[0])))return {ok:false,reason:`explicit opposing evidence for ${type}=${value}`,facts:[]};
 return {ok:true,reason:null,facts:asserted};
}
function requirements(subject,facts){
 const required=subject.executable_compatibility?.all_of??subject.requires??[];const used=[];
 for(const condition of required){const e=evidence(facts,condition);if(!e.ok)return e;used.push(...e.facts);}
 for(const condition of subject.executable_compatibility?.exclude_if??[]){const e=evidence(facts,condition);if(e.ok)return {ok:false,reason:`incompatible evidence ${condition[0]}=${condition[1]}`,facts:[]};}
 return {ok:true,reason:null,facts:used};
}
export const checkEvidenceRequirements=requirements;
function render(template,facts){
 const slots=Object.fromEntries(facts.filter(f=>f.slot&&typeof f.value==='string').map(f=>[f.slot,f.value]));
 const object=facts.find(f=>f.type==='object'&&validAssertion(f));if(object)slots.object=object.value;
 return String(template).replace(/\{([a-z0-9_]+)\}/gi,(_,k)=>slots[k]??`{${k}}`).replace(/\s+/g,' ').replace(/\s+([,.!?])/g,'$1').trim();
}
function unique(items){
 const map=new Map();for(const x of items){const k=`${x.level}:${x.query.toLowerCase()}`;const old=map.get(k);if(!old)map.set(k,{...x,source_records:[x.source_record],supporting_facts:x.supporting_facts});else{old.source_records=[...new Set([...old.source_records,x.source_record])];old.supporting_facts.push(...x.supporting_facts);}}
 return [...map.values()].map(x=>({...x,supporting_facts:[...new Map(x.supporting_facts.map(f=>[JSON.stringify(f),f])).values()]}));
}
export function createLookup(source){
 const families=source.family_records??source.familyRecords??[];const records=source.records??source.sharedRecords??[];
 const familyById=new Map(families.map(x=>[x.family_id,x]));const recordsById=new Map(records.map(x=>[x.id,x]));
 return function lookupMany({recordIds=[],facts=[]}={}){
  const expanded=[],l1=[],abstentions=[];
  for(const id of recordIds){const familyId=id.startsWith('family_')?id.slice('family_'.length):id;const fam=familyById.get(familyId);if(fam){l1.push({query:fam.level1.canonical_search_phrase,level:1,kind:'direct_context',source_record:fam.id,factual_claim:false,supporting_facts:[]});for(const child of fam.level2_record_ids??[])expanded.push(child);}else expanded.push(id);}
  const seen=new Set(),l2=[],l3=[],direct=[];
  for(const id of expanded){if(seen.has(id))continue;seen.add(id);const record=recordsById.get(id);if(!record){abstentions.push({record_id:id,reason:'unknown record'});continue;}
   const rr=requirements(record,facts);if(!rr.ok){abstentions.push({record_id:id,reason:rr.reason});continue;}
   for(const template of record.level1_templates??[]){const query=render(template,facts);if(query&&!/\{[a-z0-9_]+\}/i.test(query))direct.push({query,level:1,kind:'direct_context_template',source_record:id,factual_claim:false,supporting_facts:rr.facts});}
   for(const phrase of record.level1_associations??[]){const q=requirements(phrase,facts);if(q.ok)direct.push({query:phrase.query,level:1,kind:phrase.recommendation_type,source_record:id,factual_claim:false,supporting_facts:[...rr.facts,...q.facts],review_status:phrase.review_status??'unreviewed'});else abstentions.push({record_id:id,phrase:phrase.query,reason:q.reason});}
   for(const phrase of record.l2??[]){const q=requirements(phrase,facts);if(q.ok&&phrase.level===2)l2.push({query:phrase.query,level:2,kind:phrase.recommendation_type,source_record:id,factual_claim:false,supporting_facts:[...rr.facts,...q.facts],review_status:phrase.review_status??'unreviewed'});else if(!q.ok)abstentions.push({record_id:id,phrase:phrase.query,reason:q.reason});}
   for(const phrase of record.level3_deferred??[]){const q=requirements(phrase,facts);if(q.ok)l3.push({query:phrase.query,level:3,kind:phrase.recommendation_type,source_record:id,factual_claim:false,supporting_facts:q.facts,disposition:'deferred_out_of_mvp'});else abstentions.push({record_id:id,phrase:phrase.query,reason:q.reason});}
  }
  return {level1:unique([...l1,...direct]),level2:unique(l2),deferred_level3:unique(l3),abstentions,interpretation_claims:[],note:'Knowledge-only lookup. Suggested visual/related searches are recommendations, not factual claims. No event interpretation or automatic record retrieval is performed.'};
 };
}
export const lookupManyCompiled=createLookup(compiled.answerBearing);
