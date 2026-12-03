import {compiled as bundle,lookupManyCompiled} from './compiled-lookup.mjs';

const {canonicalKnowledge:k,answerBearing:ab}=bundle;
const STOP=new Set(('a an the and or but so if then when while after before with without for from of to in on at by as is are was were be been being it its they them their he she i we my your our his her this that what which who how do does did have has had can could would should might may will just very really ugh lol partner person thing things').split(' '));
const WORD=/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const norm=s=>String(s??'').toLocaleLowerCase('und').match(WORD)?.join(' ')??'';
const tokens=s=>norm(s).split(' ').filter(x=>x.length>1&&!STOP.has(x));
const concepts=new Map(k.concepts.map(x=>[x.id,x]));
const frames=new Map(k.frames.map(x=>[x.id,x]));
const modifiers=new Map(k.modifiers.map(x=>[x.id,x]));
const contexts=new Map(k.contexts.map(x=>[x.id,x]));
const families=new Map(ab.familyRecords.map(x=>[x.family_id,x]));
const shared=new Map(ab.sharedRecords.map(x=>[x.id,x]));

function unique(values){return [...new Set(values.filter(x=>typeof x==='string'&&x.trim()))];}
// Small, deterministic inflection equivalence for matching the saved PG
// linguistic variants to extracted surface forms (e.g. "squeezing" / "squeeze").
// This only supports retrieval compatibility; it does not infer a new event.
function morphKeys(token){
 const t=norm(token);if(!t)return [];
 const out=new Set([t]);
 if(t.length>4&&t.endsWith('ies'))out.add(`${t.slice(0,-3)}y`);
 if(t.length>4&&t.endsWith('ing')){const b=t.slice(0,-3);out.add(b);out.add(`${b}e`);if(b.length>2&&b.at(-1)===b.at(-2))out.add(b.slice(0,-1));}
 if(t.length>3&&t.endsWith('ed')){const b=t.slice(0,-2);out.add(b);out.add(`${b}e`);if(b.length>2&&b.at(-1)===b.at(-2))out.add(b.slice(0,-1));}
 if(t.length>3&&t.endsWith('es')){const b=t.slice(0,-2);out.add(b);out.add(`${b}e`);}
 else if(t.length>3&&t.endsWith('s'))out.add(t.slice(0,-1));
 return [...out];
}
function formMatches(a,b){const keys=new Set(morphKeys(a));return morphKeys(b).some(x=>keys.has(x));}
function conceptForms(id){const c=concepts.get(id);return c?[c.canonicalName,...(c.synonyms??[]),...(c.inflections??[]),...(c.linguisticForms??[])]:[];}
function addField(fields,name,values,weight){const v=unique(Array.isArray(values)?values:[values]);if(v.length)fields.push({name,values:v,weight});}
function familyDocument(f){
 const canonical=k.situation_families.find(x=>x.id===f.family_id);const frame=frames.get(f.references.frame_id);
 const fields=[];
 addField(fields,'meaning',[f.canonical_meaning,canonical?.name],3.2);
 addField(fields,'variation',[...(f.linguistic_variations??[]),canonical?.sample],4.0);
 addField(fields,'activity',f.compatibility?.activities,3.0);
 const objectIds=f.references.concepts?.filter(x=>['physical_object','place','activity','action'].includes(x.conceptType)).map(x=>x.id)??[];
 addField(fields,'object',objectIds.flatMap(conceptForms),2.6);
 addField(fields,'characteristic',(f.compatibility?.characteristics??[]).map(id=>shared.get(id)?.canonical_meaning??id),2.3);
 const contexts=[...(frame?.name?[frame.name]:[]),...(frame?.description?[frame.description]:[]),...(frame?.triggers??[]),f.references.opportunity_id?.replaceAll('_',' ')];
 addField(fields,'context',contexts,1.15);
 addField(fields,'concept',f.references.concepts?.map(x=>x.canonicalName),1.8);
 addField(fields,'evidence',f.executable_compatibility?.all_of?.map(c=>c.join(' ')),1.0);
 const negative=[...(f.counterexamples??[]),...(f.compatibility?.incompatible_contexts??[]).flatMap(x=>[x.value,x.phrase].filter(Boolean))];
 return {id:f.family_id,sourceId:f.id,kind:'family',fields,negative,raw:f,frame};
}
function sharedDocument(r){
 const fields=[];
 addField(fields,'meaning',[r.canonical_meaning,r.meaning],3.2);
 addField(fields,'variation',[...(r.variants??[]),...(r.linguistic_variations??[])],4.0);
 addField(fields,'activity',r.compatibility?.activities,3.0);
 const objectTerms=(r.compatibility?.objects??[]).flatMap(x=>concepts.has(x)?conceptForms(x):[x]);
 addField(fields,'object',objectTerms,2.6);
 addField(fields,'characteristic',r.compatibility?.characteristics,3.1);
 const contextTerms=[...(r.refs??[]).map(x=>x.replaceAll('_',' ')),...(r.references?.canonical_pg_refs??[]).map(x=>x.replaceAll('_',' ')),...(r.compatibility?.required_context??[]).map(x=>`${x.type} ${x.value}`),...(r.executable_compatibility?.all_of??[]).map(x=>x.join(' '))];
 for(const ref of r.refs??[]){const f=frames.get(ref);if(f)contextTerms.push(f.name,...(f.triggers??[]));const m=modifiers.get(ref);if(m)contextTerms.push(m.name,...(m.expressions??[]));const c=contexts.get(ref);if(c)contextTerms.push(c.name,...(c.triggers??[]));}
 addField(fields,'context',contextTerms,1.4);
 const negative=[...(r.counterexamples??[]),...(r.excludes??[]),...(r.compatibility?.incompatible_contexts??[]).flatMap(x=>[x.value,x.phrase].filter(Boolean))];
 return {id:r.id,sourceId:r.id,kind:'shared_record',fields,negative,raw:r};
}
const familyDocs=ab.familyRecords.map(familyDocument);
const sharedDocs=ab.sharedRecords.map(sharedDocument);

function bm25(text,docs,manualFacts=[]){
 const trustedFacts=manualFacts.filter(f=>f.status==='asserted'&&(f.polarity==null||['positive','affirmative'].includes(String(f.polarity).toLowerCase()))&&(f.factuality==null||['asserted','actual'].includes(String(f.factuality).toLowerCase())));
 const queryTokens=tokens([text,...trustedFacts.flatMap(f=>[f.type,f.value,f.sourceText,f.surface])].filter(Boolean).join(' '));
 const qSet=new Set(queryTokens);
 const allTerms=new Map();let totalLength=0,docCount=docs.length;
 const termData=docs.map(d=>{
  const tf=new Map();let length=0;
  for(const field of d.fields){
   const fieldTokens=field.values.flatMap(tokens);length+=fieldTokens.length;
   for(const term of fieldTokens)tf.set(term,(tf.get(term)??0)+field.weight);
  }
  totalLength+=length;
  for(const term of tf.keys())allTerms.set(term,(allTerms.get(term)??0)+1);
  return {d,tf,length};
 });
 const avg=totalLength/Math.max(1,docCount);
 const ranked=termData.map(({d,tf,length})=>{
  let score=0;const matches=[];
  for(const term of qSet){const f=tf.get(term)??0;if(!f)continue;const df=allTerms.get(term)??0;const idf=Math.log(1+(docCount-df+0.5)/(df+0.5));const value=idf*(f*2.2)/(f+1.2*(0.25+0.75*length/Math.max(1,avg)));score+=value;matches.push({term,score:Number(value.toFixed(4))});}
  let phraseBoost=0;const normalized=norm(text);
  for(const field of d.fields){if(field.weight<2)continue;for(const value of field.values){const p=norm(value);if(p.length>=6&&normalized.includes(p)){phraseBoost=Math.max(phraseBoost,Math.min(3.0,field.weight*0.55+p.split(' ').length*0.12));matches.push({phrase:p,score:Number(Math.min(3.0,field.weight*0.55+p.split(' ').length*0.12).toFixed(4))});}}}
  score+=phraseBoost;
  let negative=0;const negativeHits=[];
  for(const phrase of d.negative){const n=tokens(phrase);const overlap=n.filter(x=>qSet.has(x));if(n.length>0&&overlap.length>=Math.min(2,n.length)){negative+=1.5+overlap.length*0.35;negativeHits.push({phrase,overlap});}}
  score=Math.max(0,score-negative);
  const matchedFields=d.fields.filter(field=>field.values.some(v=>tokens(v).some(t=>qSet.has(t)))).map(x=>x.name);
  return {id:d.id,sourceId:d.sourceId,kind:d.kind,score:Number(score.toFixed(5)),matches:matches.sort((a,b)=>b.score-a.score).slice(0,12),matchedFields:[...new Set(matchedFields)],negativeHits,document:d};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 return ranked;
}

function isNegated(text){return /\b(?:not|n't|never|no|without|didn't|doesn't|don't|isn't|wasn't|weren't|cannot|can't)\b/i.test(text);}
function isNonActual(text){return /\b(?:if|might|maybe|perhaps|could|would|should|plan(?:s|ned)? to|hope(?:s|d)? to|imagine(?:s|d)?)\b/i.test(text);}
function fact(type,value,eventId,sourceText,origin){return {type,value,status:'asserted',polarity:'positive',factuality:'asserted',event_id:eventId??null,sourceText,origin};}
function automaticEvidence(expression,semantic){
 const facts=[];const missing=[];const events=semantic?.events??[];const attrs=semantic?.attributes??[];
 for(const [i,e] of events.entries()){
  const segment=e.sourceSegment??e.sourceText??expression;const factual=e.factuality==='asserted'&&!isNegated(segment)&&!isNonActual(segment);
  if(!factual){missing.push({field:'event status',event:i,reason:e.factuality!=='asserted'?'not asserted':'negated or modal cue in event segment'});continue;}
  const eid=`auto-event-${e.eventIndex??i}`;
  if(e.predicate)facts.push(fact('action',String(e.predicate).toLocaleLowerCase('und'),eid,e.predicateSpan?.text??e.sourceText,'saved_series7b_semantic_event'));
  if(e.directObject&&e.directObject!=='minutes'&&e.directObject!=='the same')facts.push(fact('object',String(e.directObject).toLocaleLowerCase('und'),eid,e.directObject,'saved_series7b_semantic_event'));
  if(/\bwait(?:s|ed|ing)?\b/i.test(e.predicate??''))facts.push(fact('event','waiting_asserted',eid,segment,'literal_predicate'));
 }
 for(const a of attrs){
  const segment=String(a.sourceText??a.value??'');if(isNegated(segment)||isNonActual(segment)){missing.push({field:a.type,event:a.eventIndex,reason:'negated or non-actual modifier'});continue;}
  const value=String(a.value??'');facts.push(fact(`attribute_${a.type}`,value,a.eventIndex==null?null:`auto-event-${a.eventIndex}`,segment,'saved_series7b_typed_attribute'));
 }
 const positive=!isNegated(expression)&&!isNonActual(expression);
 const addCue=(regex,type,value,label)=>{const m=expression.match(regex);if(m&&positive)facts.push(fact(type,value,null,m[0],`literal_context_cue:${label}`));};
 addCue(/\b(?:slowly|at a slow pace|in slow motion)\b/i,'speed','slow','explicit slow pace');
 addCue(/\b(?:so|too|very) loud(?:ly)?\b|\bloudly\b/i,'characteristic','acoustic_volume_high','explicit acoustic volume');
 addCue(/\b(?:forever|ages|all day|indefinitely|taking too long|takes too long)\b/i,'duration','prolonged','explicit prolonged duration');
 addCue(/\b(?:again and again|over and over|every few seconds|every minute|constantly|nonstop)\b/i,'frequency','excessive','explicit high recurrence');
 if(positive&&/\b(?:again|again and again|over and over|every (?:few|single|other|minute|day|time)|repeatedly|keeps?\s+\w+)\b/i.test(expression))facts.push(fact('frequency','recurring',null,expression.match(/\b(?:again(?: and again)?|over and over|every [\w ]+|repeatedly|keeps?\s+\w+)\b/i)?.[0]??expression,'literal recurrence cue'));
 const repeated=facts.some(x=>x.type==='frequency');
 if(positive&&repeated&&/\b(?:same|stays? (?:the )?same|never changes?|doesn't change|no movement|still (?:says|shows|reads))\b/i.test(expression))facts.push(fact('relationship','repetition_then_unchanged_outcome',null,expression,'explicit recurrence plus unchanged outcome cue'));
 return {facts,missing,source:{eventCount:events.length,attributeCount:attrs.length,semanticEvidenceAvailable:Boolean(semantic),usedSavedSeries7bEvents:true,usedPriorRecommendations:false}};
}

export function familyEvidenceCheck(candidate,facts,expression){
 const trusted=facts.filter(x=>x.status==='asserted'&&(x.polarity==null||['positive','affirmative'].includes(String(x.polarity).toLowerCase()))&&(x.factuality==null||['asserted','actual'].includes(String(x.factuality).toLowerCase())));
 const f=candidate.document.raw;const act=trusted.filter(x=>x.type==='action').map(x=>norm(x.value));const obj=trusted.filter(x=>x.type==='object').map(x=>norm(x.value));
 const frame=candidate.document.frame;const triggerTerms=(frame?.triggers??[]).flatMap(tokens);
 const activityTerms=[...(f.compatibility?.activities??[]),f.canonical_meaning].flatMap(tokens);
 const actionHit=act.some(a=>[...triggerTerms,...activityTerms].some(t=>tokens(t).some(term=>term.length>2&&formMatches(a,term))));
 const objectIds=f.references.concepts?.filter(c=>['physical_object','place'].includes(c.conceptType)).map(c=>c.id)??[];
 const objectTerms=objectIds.flatMap(conceptForms).flatMap(tokens);
 const objectHit=obj.some(o=>tokens(o).some(t=>objectTerms.some(term=>formMatches(t,term))));
 const exactVariation=(f.linguistic_variations??[]).some(v=>{const n=norm(v);return n.length>=8&&norm(expression).includes(n);});
 const applicable=(exactVariation&&trusted.some(x=>x.type==='action'||x.type==='object'))||(actionHit&&objectHit);
 return {applicable,actionHit,objectHit,exactVariation,requiredEvidence:{action:actionHit,object:objectHit},reason:applicable?'explicit family activity/object evidence':'family ranking alone is insufficient; missing compatible activity or object evidence'};
}

function dedupePhrases(xs){const m=new Map();for(const x of xs){const key=norm(x.query);if(!key)continue;if(!m.has(key))m.set(key,x);}return [...m.values()];}
export function retrieveExpression({expression,semantic=null,safety={eligible:true},evidenceMode='automatic',suppliedFacts=[]}={}){
 const auto=automaticEvidence(expression,semantic);
 const facts=evidenceMode==='oracle'?suppliedFacts:auto.facts;
 const rankedFamilies=bm25(expression,familyDocs,suppliedFacts.length?suppliedFacts:facts);
 const rankedShared=bm25(expression,sharedDocs,suppliedFacts.length?suppliedFacts:facts);
 const familyTop=rankedFamilies.slice(0,5).map((x,i)=>({rank:i+1,id:x.id,score:x.score,matchedFields:x.matchedFields,matches:x.matches,negativeHits:x.negativeHits}));
 const sharedTop=rankedShared.slice(0,5).map((x,i)=>({rank:i+1,id:x.id,score:x.score,matchedFields:x.matchedFields,matches:x.matches,negativeHits:x.negativeHits}));
 const gated=[];const famChecks=[];
 if(safety?.eligible!==false){
  for(const x of rankedFamilies.slice(0,5)){
   const fc=familyEvidenceCheck(x,facts,expression);famChecks.push({id:x.id,score:x.score,...fc});
   if(fc.applicable)gated.push({id:x.id,kind:'family',score:x.score});
  }
  for(const x of rankedShared.slice(0,8))gated.push({id:x.id,kind:'shared',score:x.score});
 }
 const recordIds=gated.map(x=>x.id);const lookup=safety?.eligible===false?{level1:[],level2:[],deferred_level3:[],abstentions:[],note:'suppressed by frozen Series 7B safety decision'}:lookupManyCompiled({recordIds,facts});
 const l1=dedupePhrases(lookup.level1);const l2=dedupePhrases(lookup.level2);
 const result={
  safety:{eligible:safety?.eligible!==false,reason:safety?.reason??null,source:'frozen Series 7B decision; no safety changes'},
  evidence:{mode:evidenceMode,consumed:facts,automaticProjection:auto.source,missing:auto.missing,recordApplicabilityChecks:famChecks},
  retrieval:{familyTop,sharedTop,selectedRecordIds:recordIds,rankedCandidatesAreNotApplicabilityProof:true},
  recommendations:{level1:l1,level2:l2,deferred_level3:lookup.deferred_level3,abstentions:lookup.abstentions},
  traces:{candidateRecordsChecked:recordIds.length,compatibleSharedRecords:[...new Set([...l1,...l2].flatMap(x=>x.source_records??[x.source_record]))],lookupNote:lookup.note}
 };
 return result;
}

export function rankKnowledge(expression,facts=[]){
 return {
  families:bm25(expression,familyDocs,facts).map(x=>({...x,applicability:familyEvidenceCheck(x,facts,expression)})),
  shared:bm25(expression,sharedDocs,facts)
 };
}

export function getBundleInfo(){return {version:bundle.version,sha256:bundle.compilation.sourceFingerprint,counts:bundle.summary,searchPhrases:bundle.searchReady.phraseCount,multiwordPhrases:bundle.searchReady.multiwordPhraseCount};}
