import {rankKnowledge,getBundleInfo} from './direct-retriever.mjs';
import {createLookup,checkEvidenceRequirements,compiled} from './compiled-lookup.mjs';

const bundle=compiled;
const K=bundle.canonicalKnowledge, AB=bundle.answerBearing;
const families=new Map(AB.familyRecords.map(x=>[x.family_id,x]));
const shared=new Map(AB.sharedRecords.map(x=>[x.id,x]));
const canonicalFamilies=new Map(K.situation_families.map(x=>[x.id,x]));
const contexts=K.contexts;
const TOK=/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('und');
const words=s=>{const text=String(s??'');return [...text.matchAll(TOK)].map(m=>({surface:m[0],key:norm(m[0]),start:m.index??0,end:(m.index??0)+m[0].length}));};
const STOP=new Set(('a an the and or so if then when while after before with for from of to in on at by as is are was were be been being it its they them their he she i we my your our his her this that what which who how do does did have has had can could would should might may will just really partner person someone anyone').split(' '));
const DIRECT_KEEP=new Set(('not never no without instead rather than but then while before after still on off every each twice again only near beside next empty too very both all to from for with in at by').split(' '));
function morphs(t){
 const x=norm(t),out=new Set([x]);
 if(x.length>4&&x.endsWith('ies'))out.add(`${x.slice(0,-3)}y`);
 if(x.length>4&&x.endsWith('ing')){const b=x.slice(0,-3);out.add(b);out.add(`${b}e`);if(b.length>2&&b.at(-1)===b.at(-2))out.add(b.slice(0,-1));}
 if(x.length>3&&x.endsWith('ed')){const b=x.slice(0,-2);out.add(b);out.add(`${b}e`);if(b.length>2&&b.at(-1)===b.at(-2))out.add(b.slice(0,-1));}
 if(x.length>3&&x.endsWith('es')){const b=x.slice(0,-2);out.add(b);out.add(`${b}e`);}
 else if(x.length>3&&x.endsWith('s'))out.add(x.slice(0,-1));
 return out;
}
function phraseOccurrences(text,phrase){
 const src=words(text),pat=words(phrase);if(!pat.length||pat.length>src.length)return [];
 const pkeys=pat.map(x=>morphs(x.key));const hits=[];
 for(let i=0;i+pkeys.length<=src.length;i++){
  let ok=true;for(let j=0;j<pkeys.length;j++){const s=morphs(src[i+j].key);if(![...pkeys[j]].some(k=>s.has(k))){ok=false;break;}}
  if(ok)hits.push({start:src[i].start,end:src[i+pkeys.length-1].end,text:String(text).slice(src[i].start,src[i+pkeys.length-1].end),tokenStart:i,tokenEnd:i+pkeys.length});
 }
 return hits;
}
function acousticContext(text,span){
 if(/\b(?:loudly|blaring|full volume)\b/i.test(span.text))return true;
 const nearby=text.slice(Math.max(0,span.start-34),span.end+34);
 return /\b(?:sound|voice|music|noise|talk\w*|sing\w*|chew\w*|slurp\w*|sneez\w*|tv|alarms?|speakers?|yell\w*)\b/i.test(nearby);
}
function statusOf(text,span,condition,explicitHearingConsequence=false){
 if(condition[1]==='acoustic_volume_high'&&!explicitHearingConsequence&&!acousticContext(text,span))return {ok:false,reason:'acoustic context missing for ambiguous loudness'};
 const left=text.slice(0,span.start);const boundary=Math.max(left.lastIndexOf('.'),left.lastIndexOf('!'),left.lastIndexOf('?'),left.lastIndexOf(';'),left.lastIndexOf(','))+1;const before=left.slice(boundary);
 // Closed quotations can contain negation of the quoted claim, not the next action.
 const localScope=before.replace(/“[^”]*”|"[^"]*"/g,' ');
 const preceding=words(localScope).slice(-10).map(x=>x.key.replace(/[’']/g,''));
 const within=span.text.replace(/“[^”]*”|"[^"]*"/g,' ');
 if (/\b(?:might|may|could|would|should|perhaps|maybe)\b/i.test(within) && condition[1]!=='replenishment_explicitly_deferred')
  return {ok:false,reason:'uncertain action inside the matched span'};
 const explicitSemanticNegation=(condition[0]==='event'&&condition[1]==='relevant_action_omitted')||
   (condition[0]==='quantity'&&condition[1]==='insufficient_for_explicit_purpose');

 if(/^[^.!;]+\?\s*$/.test(text) && !/[“”"]/u.test(text))return {ok:false,reason:'question form; no asserted event'};
 if(/^\s*(?:if|suppose|imagine|what if)\b/i.test(text)||/\b(?:if|maybe|perhaps|might|may|could|would|should|hope(?:s|d)? to|plan(?:s|ned)? to|intend(?:s|ed)? to|imagine(?:s|d)?)\b/i.test(before))return {ok:false,reason:'conditional, hypothetical, or planned scope'};
 if(!explicitSemanticNegation&&preceding.some(x=>['not','never','no','without','doesnt','dont','didnt','isnt','wasnt','wont','cannot','cant','couldnt'].includes(x))){
  return {ok:false,reason:'matching cue is locally negated'};
 }
 if(/\b(?:asked|told|requested|reminded|asks?|wants?|tells?)\b.{0,36}\bto\b[^.!?;]{0,40}$/i.test(localScope))return {ok:false,reason:'requested action is not evidence that the action occurred'};
 return {ok:true,reason:'affirmed source span'};
}
function factFrom(condition,span,recordId,variant,extra={}){
 const [type,value]=condition;const omission=type==='event'&&value==='relevant_action_omitted';
 return {type,value,status:'asserted',polarity:'positive',factuality:'asserted',modality:'none',event_id:null,sourceText:span.text,source_span:{start:span.start,end:span.end},origin:'compiled_pg_linguistic_variant',source_record:recordId,matched_variant:variant,evidence_semantics:omission?'asserted_omission':type==='quantity'&&value==='insufficient_for_explicit_purpose'?'asserted_insufficiency':'explicit_or_curated_variant',...extra};
}
function aliasMatches(text,aliases){for(const alias of aliases){const x=phraseOccurrences(text,alias);if(x.length)return x[0];}return null;}
function supplementalContext(text,condition,record,baseSpan){
 const [type,value]=condition;if(type!=='context')return null;
 const raw=norm(text);
 const signatures={
  room_empty_after_use:[/\b(?:empty|vacant|unoccupied)\s+(?:room|house|space)\b/i,/\b(?:room|house|space)\b.{0,24}\b(?:empty|vacant|unoccupied)\b/i],
  vehicle_fuel:[/\b(?:car|vehicle|fuel|gas tank|gasoline|petrol)\b/i],
  consumable_container_returned_to_normal_storage:[/\b(?:carton|bottle|container|jar|milk|juice)\b.{0,36}\b(?:back|returned|put|placed|stored)\b.{0,28}\b(?:fridge|refrigerator|cupboard|pantry|shelf|storage)\b/i,/\b(?:back|returned|put|placed|stored)\b.{0,32}\b(?:fridge|refrigerator|cupboard|pantry|shelf)\b/i],
  explicit_preference_mismatch:[/\b(?:prefer|preference|wants?|needs?)\b.{0,45}\b(?:but|while|whereas|other|different|instead)\b/i],
 };
 const direct=norm(value.replaceAll('_',' '));
 if(direct.length>5&&raw.includes(direct))return {start:text.toLocaleLowerCase('und').indexOf(direct),end:text.toLocaleLowerCase('und').indexOf(direct)+direct.length,text:direct,origin:'explicit_context_value'};
 const rules=signatures[value];if(rules){for(const rx of rules){const m=rx.exec(text);if(m)return {start:m.index,end:m.index+m[0].length,text:m[0],origin:'explicit_context_signature'};}}
 if(value==='multiple_sleep_setup_requirements'){
  const sleepTriggers=contexts.find(x=>x.id==='ctx_bedtime_rest')?.triggers??[];
  const sleep=sleepTriggers.map(x=>phraseOccurrences(text,x)[0]).find(Boolean);
  const hasTwoPreferences=/\b(?:one|one person|my partner|they)\b.{0,70}\b(?:the other|i|me|while)\b/i.test(text)&&/\b(?:quiet|noise|warm|cold|cool|fan|light|darkness|pillow|sleep|temperature)\b/i.test(text);
  if(sleep&&hasTwoPreferences)return {...sleep,origin:'canonical_bedtime_context_plus_two_preference_mentions'};
 }
 if(value==='room_empty_after_use'){
  const empty=aliasMatches(text,['empty room','vacant room','unoccupied room']);
  if(empty&&baseSpan&&/\b(?:left on|still running|still playing|overnight|after use|after leaving|kept running|kept playing)\b/i.test(text))return {...empty,origin:'explicit_empty_space_and_retained_state'};
 }
 return null;
}
// Evidence aliases for existing typed meanings. Each pattern supplies a source
// span rather than using similarity or a retrieved recommendation as evidence.
const evidenceAliases = {
 char_ordinary_recurrence: /\b(?:repeatedly|repeating|twice|constantly|every\s+(?:night|day|morning|evening|week|weekend|hour)|keeps?\s+[a-z]+ing)\b/gi,
 char_acoustic_volume: /\b(?:(?:too\s+|very\s+)?loud\s+(?:chewing|slurping|sneezing|music|singing|talking|speech|sounds?|noises?|tv|speakers?|alarms?)|(?:music|tv|sound|noise|voice|speakers?|alarm)\b[^.!?;]{0,20}\btoo loud)\b/gi,
 char_object_placement_mismatch: /\b(?:leav\w*|put\w*|plac\w*|set\w*)\b[^.!?;]{1,60}\b(?:near|beside|outside|next to)\b[^.!?;]{1,60}\b(?:rather than|instead of|but not)\s+(?:in|inside)\b[^.!?;]{1,36}/gi,
 char_attention_distraction_missed_content: /\b(?:check\w*|scroll\w*|look\w*)\b[^.!?;]{0,35}\b(?:phone|screen|messages)\b[^.!?;]{0,85}\b(?:then|later|afterward)\b[^.!?;]{0,25}\b(?:asks?|asking|demands?|demanding|needs?|needing|wants?|request\w*)\b[^.!?;]{0,25}\b(?:recap|repeat|summary|what happened)\b|\btalk\w*\s+(?:during|through|over)\b[^.!?;]{0,65}\b(?:scene|show|episode|movie)\b[^.!?;]{0,55}\b(?:then|later)\s+ask\w*[^.!?;]{0,35}\bwhat happened\b/gi,
 char_claim_action_mismatch: /\b(?:say\w*|said|claim\w*|insist\w*)\b[^.!?;]{0,35}\bnot hungry\b[^.!?;]{0,25}\b(?:before|then|but)\b\s+(?:(?:they|he|she)\s+)?(?:eat\w*|ate|tak\w* a bite)\b/gi,
 char_food_taken_from_other_person: /\b(?:eat\w*|ate|tak\w*|took)\s+(?:(?:half|some|most|all)\s+of\s+)?(?:the\s+)?(?:my|your|(?:other|another)\s+person['’]s|(?:their|my|your)\s+partner['’]s)\s+(?:fries|snacks?|food|meal|dessert|sandwich|chips)\b/gi,
 char_shared_activity_started_early: /\b(?:start\w*|begin\w*|began)\b[^.!?;]{0,45}\bwithout waiting\b[^.!?;]{0,40}\b(?:agree\w*|plan\w*|promis\w*)\b[^.!?;]{0,45}\btogether\b/gi,
 char_preference_difference: /\b(?:need\w*|prefer\w*|want\w*)\b[^.!?;]{1,85}\b(?:while|whereas|but)\b\s+(?:their partner|my partner|the other(?: person)?|i|we)\s+(?:need\w*|prefer\w*|want\w*)\s+(?:none of (?:it|that)|(?:something )?different)\b/gi,
 char_accumulation: /\b(?:piles? up|pil(?:ed|ing) up|(?:room|house|counter|sink|table) fills? (?:up )?with|(?:room|house|counter|sink|table) is filling (?:up )?with)\s+(?:[a-z]+[- ]){0,3}(?:glasses|cups|dishes|plates|boxes|bottles|clothes)\b/gi,
 char_container_empty_returned: /\b(?:put\w*|return\w*|plac\w*)\b[^.!?;]{0,24}\bempty\b[^.!?;]{0,70}\b(?:carton|bottle|container|jar|box)s?\b[^.!?;]{0,35}\b(?:back|returned)\b[^.!?;]{0,25}\b(?:fridge|refrigerator|cupboard|pantry|shelf)\b/gi,
 char_low_container_residue: /\b(?:empty|nearly empty|almost empty)\s+(?:[a-z]+\s+){0,2}(?:carton|bottle|container|jar|box)s?\b/gi,
 char_resource_low_deferred_action: /\b(?:fuel|gas) tank\b[^.!?;]{0,20}\b(?:nearly|almost) empty\b[^.!?;]{0,55}\b(?:get|buy) (?:gas|fuel) later\b/gi,
 char_cleanup_residue_on_shared_surface: /\b(?:leav\w*|left)\b[^.!?;]{0,75}\b(?:crumbs|wrappers|dirty plates|used cups)\b[^.!?;]{0,25}\bon (?:the |a )?(?:[a-z]+ )?(?:table|counter)\b/gi,
 char_small_residue_before_cleanup: /\b(?:leav\w*|left)\b[^.!?;]{0,15}\b(?:one (?:last )?sip|a small sip)\b[^.!?;]{0,30}\b(?:glass|cup|mug)\b[^.!?;]{0,50}\b(?:then|before)\b[^.!?;]{0,25}\b(?:dishwasher|washing (?:it|the (?:cup|glass|mug)))\b/gi,
 char_obstruction_shared_path: /\b(?:stand\w*|stood)\b[^.!?;]{0,25}\bin (?:the |a )?(?:kitchen |hallway )?(?:path|aisle|doorway)\b[^.!?;]{0,20}\bwhile\s+(?:the other person|someone else|i|my partner)\b[^.!?;]{0,28}\b(?:cook\w*|carry\w*|walk\w*)\b/gi,
};
function aliasSpans(text,id){
 const pattern=evidenceAliases[id];
 if(!pattern)return [];
 return [...text.matchAll(pattern)].map(m=>({variant:id,span:{start:m.index,end:m.index+m[0].length,text:m[0]},origin:'compatible_source_phrase'}));
}
function supportedFacts(text){
 const facts=[],recordEvidence=[],rejected=[],matchedRecordIds=new Set();
 for(const r of AB.sharedRecords){
  const variants=[...new Set([...(r.variants??[]),...(r.linguistic_variations??[])])];const hits=aliasSpans(text,r.id);
  for(const variant of variants)for(const span of phraseOccurrences(text,variant))hits.push({variant,span});
  // Canonical source variants are explicit retrieval/evidence links. A retrieval score alone never creates facts.
  for(const {variant,span,origin='compiled_pg_linguistic_variant'} of hits){
   const base=r.executable_compatibility?.all_of??r.requires??[];if(!base.length)continue;
   const accepted=[];const rejectedConditions=[];
   for(const condition of base){const status=statusOf(text,span,condition);if(status.ok)accepted.push(factFrom(condition,span,r.id,variant,{origin,status_reason:status.reason}));else rejectedConditions.push({condition,reason:status.reason,source_span:{start:span.start,end:span.end,text:span.text}});}
   if(accepted.length){matchedRecordIds.add(r.id);facts.push(...accepted);}
   rejected.push(...rejectedConditions);
   recordEvidence.push({record_id:r.id,variant,source_span:{start:span.start,end:span.end,text:span.text},base_conditions:base,produced:accepted.map(x=>[x.type,x.value]),rejected:rejectedConditions});
  }
 }
 // Reusable action-before-response construction derived from the two stored PG
 // variants. It recognizes the relation without treating “without waiting” as
 // evidence that waiting actually happened.
 const responseRecord=shared.get('char_action_before_response');
 if(responseRecord){
  const actionStarts=[];for(const p of ['takes a bite','starts','begins'])for(const span of phraseOccurrences(text,p))actionStarts.push(span);
  const responseStarts=[];for(const p of ['answer','reply','response'])for(const span of phraseOccurrences(text,p))responseStarts.push(span);
  const rawMarkers=[...text.matchAll(/\b(?:before|without\s+waiting)\b/ig)].map(m=>({start:m.index??0,end:(m.index??0)+m[0].length,text:m[0]}));
  for(const a of actionStarts){for(const marker of rawMarkers.filter(x=>x.start>=a.end)){const response=responseStarts.find(x=>x.start>=marker.end&&x.start-marker.end<36&&!/[.!?;]/.test(text.slice(a.end,x.start)));if(!response)continue;const span={start:a.start,end:response.end,text:text.slice(a.start,response.end)};const condition=['relationship','action_before_response'];const status=statusOf(text,span,condition);if(!status.ok){rejected.push({condition,reason:status.reason,source_span:span});continue;}const variant=marker.text.toLowerCase().startsWith('without')?'starts without waiting for a reply':'takes a bite before an answer';facts.push(factFrom(condition,span,responseRecord.id,variant,{origin:'linked_pg_action_before_response_construction',status_reason:status.reason}));matchedRecordIds.add(responseRecord.id);recordEvidence.push({record_id:responseRecord.id,variant,source_span:span,base_conditions:[condition],produced:[condition]});break;}}
 }
 // Existing linked modifier records can provide equivalent direct evidence. Restrict mappings to
 // compatible typed meanings; lexical overlap alone is not sufficient.
 const modifierMap={mod_excessive_duration:new Set(['char_duration_prolonged']),mod_excessive_intensity:new Set(['char_acoustic_volume'])};
 for(const r of AB.sharedRecords){
  const req=r.executable_compatibility?.all_of??r.requires??[];
  for(const ref of r.refs??r.references?.canonical_pg_refs??[]){
   if(!modifierMap[ref]?.has(r.id))continue;
   const mod=K.modifiers.find(x=>x.id===ref);if(!mod)continue;
   for(const cue of mod.expressions??[]){
    // Keep duration evidence event-oriented: standalone “unending/prolonged” does not bind to an activity.
    if(ref==='mod_excessive_duration'&&/^(?:unending|prolonged)$/i.test(cue))continue;
    for(const span of phraseOccurrences(text,cue))for(const condition of req){
     if(ref==='mod_excessive_duration'&&!(condition[0]==='duration'&&condition[1]==='prolonged'))continue;
     if(ref==='mod_excessive_intensity'&&!(condition[0]==='characteristic'&&condition[1]==='acoustic_volume_high'))continue;
     const status=statusOf(text,span,condition);if(!status.ok){rejected.push({condition,reason:status.reason,source_span:{start:span.start,end:span.end,text:span.text}});continue;}
     matchedRecordIds.add(r.id);facts.push(factFrom(condition,span,r.id,cue,{origin:'canonical_pg_modifier_link',modifier_id:ref,status_reason:status.reason}));
     recordEvidence.push({record_id:r.id,variant:cue,source_span:{start:span.start,end:span.end,text:span.text},base_conditions:[condition],produced:[[condition[0],condition[1]]],origin:'canonical_pg_modifier_link'});
    }
   }
  }
 }
 // Deduplicate repeated matches while retaining the shortest exact source span for a fact/source.
 const byKey=new Map();for(const f of facts){const key=[f.type,f.value,f.source_span.start,f.source_span.end,f.source_record].join('|');if(!byKey.has(key))byKey.set(key,f);}
 return {facts:[...byKey.values()],recordEvidence,matchedRecordIds:[...matchedRecordIds],rejected};
}
// Extra Level 2 evidence uses the same typed facts and lookup as the compiled
// phrases. It stays out of the evidence passed to the existing Level 1 ranker.
const repetitiveAction = /\b(?:check|press|push|tap|click|try|refresh|restart|open|close|chang|adjust|fold|mark|ask|repeat|wash|turn)(?:es|s|ed|ing|e|y|ies|ied)?\b/i;
const repeatCount = /\b(?:twice|thrice|(?:[2-9]|[1-9]\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|multiple|dozens of)\s+times)(?!\s+(?:as|more|less|larger|smaller|longer|faster|slower|the|\d)\b)\b/gi;
const repeatedCue = /\b(?:keeps?\s+[a-z]+ing|again and again|repeatedly|over and over|constantly)\b/i;
const newLevel2Patterns = {
 char_ordinary_recurrence: [
  /\b(?:each|every|once per)\s+(?:time|minute|hour|day|morning|afternoon|evening|night|week|weekend|month)\b/gi,
  /\b(?:fold\w*|mark\w*|check\w*|stamp\w*|label\w*|sort\w*|tap\w*)\s+[^.!?;,]{0,40}\b(?:each|every)\s+(?:page|item|piece|box|drawer|shelf|button|line|row)\b/gi,
 ],
 char_explicit_excess_quantity: [
  /\b(?:so much|so many)\b[^.!?;]{1,55}\b(?:that|until)\b[^.!?;]{0,40}\b(?:can(?:not|['’]t) see|spill\w*|overflow\w*|won['’]t fit|couldn['’]t fit|no room)\b/gi,
  /\b(?:way more than (?:we|they|he|she|i) need(?:ed)?|more than (?:can|could|will) fit)\b/gi,
 ],
 char_high_physical_intensity: [
  /\b(?:shak\w*|shook|scrub\w*|push\w*|pull\w*|stir\w*|squeez\w*|slam\w*|rub\w*)\b[^.!?;,]{0,40}\b(?:so vigorously|too hard|with (?:all (?:their|his|her) strength|excessive force)|as hard as (?:they|he|she) could)\b/gi,
 ],
 char_duration_prolonged: [
  /\b(?:takes? forever|spent ages|for what felt like hours|for far too long|for much longer than necessary)\b/gi,
 ],
 char_relative_completion_delay: [
  /\b(?:took|takes?|lasted)\b[^.!?;,]{0,30}\b(?:longer than (?:expected|agreed|planned|promised)|past the (?:agreed|promised) time)\b/gi,
 ],
 char_unnecessary_complexity: [
  /\b(?:spend\w*|spent|takes?|took)\s+(?:more time|longer)\s+(?:cleaning|polishing|adjusting|arranging|setting up|configuring)\b[^.!?;,]{1,42}\bthan\s+(?:actually\s+)?(?:wearing|using)\s+(?:it|them|the same\b[^.!?;,]{1,25})\b/gi,
  /\b(?:takes?|took|uses?|used|spends?|spent)\b[^.!?;,]{0,25}\b(?:far more effort than needed|much more work than necessary)\b/gi,
 ],
 char_omitted_action: [
  /\b(?:forgot|forgets?|forgetting|fails?|failed)\s+to\s+(?:finish|refill|replace|put away|turn off|turn on|close|start|empty|restock|recharge|wash|return)\b/gi,
  /\b(?:put\w*|return\w*)\b[^.!?;]{0,52}\bback\b[^.!?;]{0,42}\bwithout\s+(?:refilling|restocking|recharging|replacing|washing|cleaning|emptying)\s+(?:it|them|the same\b[^.!?;]{1,25})\b/gi,
  /\b(?:leaves?|left|leaving)\s+(?:the|his|her|their)\s+[^.!?;,]{1,38}\s+(?:unfinished|half[- ]done)\b/gi,
  /\b(?:starts?|started|begins?|began)\b[^.!?;]{1,55}\b(?:but|and)\s+(?:then\s+)?(?:never finishes|never finished|stops? halfway|stopped halfway|leaves? it unfinished)\b/gi,
 ],
 char_disproportionate_preparation: [
  /\b(?:packs?|packed|brings?|brought|prepares?|prepared)\b[^.!?;]{0,60}\b(?:more than (?:is|was) needed|more than (?:they|he|she|we|i) (?:need|needed))\b/gi,
 ],
 char_claim_action_mismatch: [
  /\b(?:says?|said|claims?|claimed|insists?|insisted)\s+(?:(?:they|she|he|i)\s+)?(?:do(?:es)? not|don['’]t|doesn['’]t|didn['’]t) need (?:any )?(?:directions|help)\b[^.!?;]{0,28}\b(?:but|then)\s+(?:(?:and|then)\s+)?(?:asks?|asked)\b[^.!?;]{0,30}\b(?:which way|how to get (?:to|there)|for (?:directions|help))\b/gi,
 ],
 char_repetition_without_progress: [
  /\b(?:keeps?\s+[a-z]+ing|again and again|over and over|repeatedly)\b[^.!?;]{0,75}\b(?:but|yet|even though|although)\s+(?:nothing (?:changes|happens|works)|(?:it|the [a-z]+) (?:still (?:doesn['’]t work|won['’]t work|doesn['’]t respond|isn['’]t working)|stays? the same))\b/gi,
  /\b(?:keeps?\s+)?(?:press\w*|push\w*|click\w*|tap\w*)\b[^.!?;]{0,35}\b(?:button\w*|remote|controller)\b[^.!?;]{0,30}\b(?:even though|although|but)\b[^.!?;]{0,24}\bbatter(?:y|ies)\s+(?:is|are|was|were)\s+(?:dead|flat)\b/gi,
 ],
};

// Explicit counts on both sides are comparable when the sentence states a
// smaller requirement for the same items. A trip length alone is not a need.
const countWords=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
function itemCount(value){
 return /^\d+$/.test(value)?Number(value):countWords.indexOf(value.toLowerCase());
}
const countedPreparation=/\b(?:packs?|packed|brings?|brought)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+([a-z]+)\s+for\b[^.!?;]{1,42}\b(?:but|when)\s+(?:(?:they|he|she|i)\s+)?(?:only\s+need(?:s|ed)?|need(?:s|ed)?\s+only)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b(?:\s+([a-z]+))?/gi;
const oppositeAction=/\b(?:says?|said|claims?|claimed|insists?|insisted)\s+(?:(?:he|she|they|i)\s+)?(?:will not|won['’]t)\s+([a-z]+)(?: it| them)?\s*,?\s*(?:but|and)\s+(?:then\s+)?([a-z]+)\b/gi;

// These constructions bind the variable parts of a phrase before emitting an
// existing record's conditions. Captures are source text, never query terms.
function constructionEvidence(text, add) {
 function scan(pattern, id, compatible = () => true, extra = []) {
  for (const match of text.matchAll(pattern)) {
   if (compatible(match)) add(id, match, extra);
  }
 }
 scan(/\b(?:spend(?:s|ing)?|spent|tak(?:e|es|ing)|took)\s+(?:(?:what feels? like|absolutely)\s+)?(?:ages|forever)\b/gi, 'char_duration_prolonged');

 // Extra time on an overhead activity relative to doing the activity itself.
 scan(/\b(?:spends?|spent|spending)\s+(?:more time|longer)\s+(\w+ing)\b([^.!?;,]{0,65}?)\s+than\s+(?:actually\s+)?(\w+ing)\s+(?:(?:to|with|on)\s+)?(it|them|there|that same\s+\w+)\b/gi,
  'char_unnecessary_complexity', ([, overhead, context, activity]) =>
   /^(?:choosing|deciding|selecting|planning|preparing|setting|organizing|arranging|researching|configuring|polishing|cleaning|packing)$/i.test(overhead)
   && !/\b(?:not|never|instead|without)\b/i.test(context)
   && overhead.toLowerCase() !== activity.toLowerCase());

 // A habitual clause needs an actual activity, not an offer ("whenever you like").
 scan(/\b(?:whenever|every time)\s+(?:i|we|you|he|she|they|someone|anyone|everybody|the\s+\w+)\s+(?!want\b|like\b|wish\b|can\b|might\b|may\b|would\b|do(?:es)?n['’]t\b|do(?:es)? not\b)[a-z]+\b/gi,
  'char_ordinary_recurrence', m => /\b[a-z]{2,}(?:s|ed|ing)\b/i.test(text.slice(0,m.index)) ||
   /^\s*[^.!?;]{0,35},\s*(?:i|we|he|she|they)\s+\w+/i.test(text.slice(m.index+m[0].length)));

 // Consequence establishes obstructed hearing or excess material, rather than
 // converting a bare number, neutral result, or abstract feeling into excess.
 scan(/\b(?:so (?:loud(?:ly)?|deafening)|(?:music|sound|stereo|volume|speakers?|tv)\s+(?:up\s+)?so (?:much|high))\s+(?:that\s+)?[^.!?;,]{0,28}?\b(?:can(?:not|['’]t)|couldn['’]t|can (?:barely|hardly))\s+hear\b/gi,'char_acoustic_volume');
 scan(/\bso (?:much|many)\s+([a-z][a-z -]{0,44}?)\s+that\s+[^.!?;,]{0,50}?\b(?:disappears? (?:under|beneath)|is (?:buried|submerged|covered)|overflow(?:s|ed)?|spills? (?:out|over)|won['’]t (?:fit|close)|runs? out of (?:room|space))\b/gi,
  'char_explicit_excess_quantity', m=>! /\b(?:not|never|if|wish|love|hope)\b/i.test(m[1]));

 // Link the denied action and its patient to the later affirmative action.
 // Subjects must be shared by coordination or explicitly repeated.
 scan(/\b(he|she|they|i)\s+(?:says?|said|claims?|claimed|insists?|insisted)\s+(?:(he|she|they|i)\s+)?(?:never|won['’]t|will not|doesn['’]t|does not|don['’]t|do not)\s+([a-z]+)\s+([^.!?;,]{1,35}?)\s*,?\s*(?:but(?: then)?|and then|then)\s+(?:(he|she|they|i)\s+)?([a-z]+)\s+([^.!?;,]{1,45})/gi,
  'char_claim_action_mismatch', ([,speaker,denier,denied,object,actor,actual,patient])=>{
   const sameActor=[denier,actor].every(subject=>!subject||norm(subject)===norm(speaker));
   const noun=s=>norm(s).replace(/^(?:(?:my|the|that|this|any|their|his|her|a|an)\s+)+/,'').trim();
   return sameActor && [...morphs(actual)].some(form=>morphs(denied).has(form))
    && (/^(?:it|them)$/i.test(patient.trim()) || noun(patient)===noun(object));
  });

 // A quantity can stand for the previously mentioned object in a coordinated
 // repeated action. Restrict ellipsis to a bare count at the clause end.
 scan(/\b(he|she|they|i)\s+(?:says?|said|claims?|claimed|insists?|insisted)\s+(?:(he|she|they|i)\s+)?(?:never|won['’]t|will not|doesn['’]t|does not|don['’]t|do not)\s+([a-z]+)\s+([^.!?;,]{1,35}?)\s*,?\s*(?:but(?: then)?|and then|then)\s+(?:(he|she|they|i)\s+)?([a-z]+)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?=[.!?;]|$)/gi,
  'char_claim_action_mismatch', ([,speaker,denier,denied,object,actor,actual,count])=>
   [denier,actor].every(subject=>!subject||norm(subject)===norm(speaker))
   && !/\b(?:not|never|unless|if|except|until|more than|less than)\b/i.test(object)
   && !/\b(?:another time|again|anymore|today|tomorrow)\b/i.test(object)
   && [...morphs(actual)].some(form=>morphs(denied).has(form)) && itemCount(count)>0);
 // Promise followed by explicit incompatible execution, with a bare count
 // referring to the previously mentioned object. Preserve actor and action.
 scan(/\b(he|she|they|i)\s+(?:promises?|promised|vows?|vowed)\s+not to\s+(\w+)\s+([^.!?;,]{1,35}?)\s*(?:but(?: then)?|and then|then)\s+(?:(he|she|they|i)\s+)?(\w+)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?=[.!?;]|$)/gi,'char_claim_action_mismatch',m=>(!m[4]||norm(m[1])===norm(m[4]))&&[...morphs(m[2])].some(x=>morphs(m[5]).has(x))&&itemCount(m[6])>0&&!/\b(?:if|unless|except|until|more than|less than|tomorrow|today|might|may|could|would)\b/i.test(text));
 // The activity named in prepared equipment can license the same activity
 // being left unstarted, without an inventory of equipment names.
 scan(/\b(?:gets?|getting|got)\s+([^.!?;,]{1,55}?)\s+ready\s*,?\s*(?:but|and)\s+(?:then\s+)?never\s+(?:starts?|started|begins?|began)\s+(\w+)\b/gi,
  'char_preparation_without_execution', ([,prepared,execution])=>
   words(prepared).some(token=>token.key.endsWith('ing')&&[...morphs(token.key)].some(form=>morphs(execution).has(form))));
 // A pronoun can refer back to the prepared item when both actions share
 // a subject. A different named object needs its own functional evidence.
 scan(/\b(?:sets? up|set up|prepar\w*|load\w*|pack\w*)\s+(?:(?:the|a|an|my|their|his|her)\s+)?([\w-]+(?:\s+[\w-]+){0,3}?)\s*,?\s*(?:but|and|then)\s+(?:still\s+)?(?:never|forgot to|forgets to)\s+(?:starts?|started|uses?|used|begins?|began|turned on|turns on)\s+(?:the\s+)?([\w-]+)\b/gi,
  'char_preparation_without_execution', ([,prepared,target])=>/^(?:it|them)$/i.test(target)||norm(prepared).split(/\s+/).at(-1)===norm(target));
 // An explicit purpose provides the execution slot for arbitrary activities.
 scan(/\b(?:prepar\w*|set(?:s|ting)? up|laid out|lays? out|gather\w*|assembl\w*)\s+[^.!?;,]{1,45}?\s+(?:for|to)\s+([a-z]+)\b[^.!?;,]{0,30}?,?\s+(?:but|and)\s+(?:then\s+)?never\s+(?:starts?|started|begins?|began)\s+(\w+)/gi,
  'char_preparation_without_execution', ([,goal,execution])=> /^(?:it|them)$/i.test(execution)
   || [...morphs(goal)].some(form=>morphs(execution).has(form))
   || (/^(?:breakfast|lunch|dinner|supper|meal)$/i.test(goal)&&/^(?:cooking|baking)$/i.test(execution)));
 scan(/\b(?:look(?:s|ed|ing)?|search(?:es|ed|ing)?)\s+for\s+(?:(?:my|his|her|their|the|our)\s+)?([\w-]+(?:\s+[\w-]+){0,2}?)\s+(?:while|when|even though)\s+(?:already\s+)?(?:wearing|holding|carrying)\s+(it|them|(?:the|those)\s+[\w-]+)\b/gi,
  'char_search_with_possession', ([,item,held])=>/^(?:it|them)$/i.test(held)||norm(item)===norm(held).replace(/^(?:the|those) /,''));
 // Active use of the same communication device is evidence of possession.
 scan(/\b(?:look(?:s|ed|ing)?|search(?:es|ed|ing)?)\s+for\s+(?:(?:my|his|her|their|the|our)\s+)?(?:(?:mobile|cell|smart|cordless)\s+)?(?:phone|handset|walkie[- ]talkie)\s+(?:while|when|even though)\s+(?:already\s+)?(?:talking|speaking|calling)\s+on\s+it\b/gi,
  'char_search_with_possession');
 scan(/\b(he|she|i|they)\s+(?:search\w*|look\w*)\s+for\s+(?:his|her|my|their|the)\s+[\w-]+(?:\s+[\w-]+){0,2}?\s+(?:while|when|even though)\s+(?:it|they)\s+(?:is|are|was|were)\s+(?:(?:already|sitting|resting)\s+)*(?:on|in)\s+(his|her|my|their)\s+(?:hand|head|pocket|wrist|lap|hands)\b/gi,
  'char_search_with_possession', ([,actor,owner])=>({he:'his',she:'her',i:'my',they:'their'})[norm(actor)]===norm(owner));

 scan(/\b(?:leav(?:e|es|ing)|left|put(?:s|ting)?|return\w*|plac\w*)\s+(?:the |an? |that )?(?:almost |nearly |completely )?empty\s+(?:[a-z-]+\s+){0,2}?(?:box|jar|carton|bottle|packet|container|tin|tub)s?\s+(?:back\s+)?(?:in|into|on|to)\s+(?:the |a |its )?(?:pantry|shelf|drawer|fridge|refrigerator|cupboard|cabinet|freezer)\b/gi,
  'char_container_empty_returned', ([span])=>
   !/\b(?:for (?:storing|keeping|holding|organizing)|to (?:store|keep|hold|organize|reuse|recycle)|as (?:a|an) (?:storage|container))\b/i.test(text) && (/\b(?:pantry|fridge|freezer|refrigerator|bottle|carton|jar|packet)\b/i.test(span)
   || /\b(?:snack|food|milk|juice|chocolate|biscuits?|tea|coffee|cereal|last piece)\b/i.test(text)), [['context','consumable_container_returned_to_normal_storage']]);
 scan(/\b(?:leaves?|left|leaving)\s+(?:the |a |an )?[\w-]+(?:\s+[\w-]+){0,2}?\s+(?:playing|running|switched on|turned on)\s+(?:after|when|once)\s+(?:everyone|everybody|the last person|we all|they all)\s+(?:(?:has|had|have)\s+)?(?:left|leaves|goes outside|went outside|gone (?:outside|upstairs|downstairs)|went (?:upstairs|downstairs))\b/gi,
  'char_appliance_active_state_retained', ([span])=>
   /\b(?:radio|tv|television|fan|player|speaker|monitor|screen|lamp|light|projector|heater|stereo|conditioner|purifier|humidifier|machine|washer|dryer|oven|kettle)\b/i.test(span)
   && !/\b(?:still (?:there|inside|in the room)|stayed (?:behind|inside))\b/i.test(text), [['context','room_empty_after_use']]);
 scan(/\b(?:starts?|started|begins?|began)\s+(?:our|their shared|the shared|our planned)\s+[\w-]+(?:\s+[\w-]+){0,2}?\s+before\s+(?:everyone else|the others|we|i|my partner)\s+(?:is|are|was|were|am)\s+(?:ready|there|seated)\b/gi,'char_shared_activity_started_early');
}

// Level 2 only: use existing modifier vocabulary as a lexical cue index.
// Keep ambiguous modifier meanings separate; do not activate from BM25 rank.
const modifierLexicon = [
 {id:'char_ordinary_recurrence',ref:'mod_recurring_frequency',exclude:['forever','without fail'],extra:['over and over','non-stop','time and again']},
 {id:'char_duration_prolonged',ref:'mod_excessive_duration',exclude:['prolonged','unending'],extra:['for what feels like hours','for what felt like hours','ridiculous amount of time','absurd amount of time','for far too long']},
 {id:'char_speed_slow',extra:["at a snail's pace",'at a glacial pace','at a painfully slow pace','at a painfully slow speed']},
 {id:'char_acoustic_volume',ref:'mod_excessive_intensity',exclude:['piercing','screaming','shouting'],extra:['at maximum volume','at full volume','at the highest volume','at top volume','at max volume']},
].map(spec=>({...spec,cues:[...new Set([...(K.modifiers.find(m=>m.id===spec.ref)?.expressions??[]),...(spec.extra??[])])].filter(c=>!spec.exclude?.includes(c))}));
function modifierLexicalEvidence(text,add){
 // Canonicalize apostrophes without changing character offsets or Level 1.
 const normalized=text.replace(/[’‘]/g,"'");
 for(const spec of modifierLexicon){
  for(const cue of spec.cues){
   for(const hit of phraseOccurrences(normalized,cue)){
    const left=normalized.slice(0,hit.start),right=normalized.slice(hit.end);
    const before=left.split(/[.!?;,]/).at(-1),after=right.split(/[.!?;,]/)[0];
    const clause=before+hit.text+after;
    // These added lexical cues are deliberately conservative around uncertainty,
    // negation, quotation, and future/planned actions. Existing paths unchanged.
    if(/["“”]/.test(clause)||/\b(?:if|unless|suppose|imagine|might|may|could|would|should|will|plan(?:s|ned)? to|hope(?:s|d)? to|intend(?:s|ed)? to)\b/i.test(clause))continue;
    if(/\b(?:not|never|no longer|without|doesn't|don't|didn't|isn't|wasn't|won't|can't|cannot)\b/i.test(clause))continue;
    if(/\b(?:called|titled|named|lyrics|song title)\b/i.test(clause))continue;
    if(spec.id==='char_ordinary_recurrence'){
     if(cue==='all the time'&&/\b(?:have|has|had)\s*$/i.test(before))continue;
     if(cue==='all the time'&&/^\s+in the world\b/i.test(after))continue;
     if(['nonstop','non-stop'].includes(cue)&&/^\s*(?:flight|train|service|route)\b/i.test(after))continue;
     if(cue==='always'&&/^\s+(?:available|welcome|there for|on time|ready|happy|helpful|wanted|wants|hopes|plans|be|been)\b/i.test(after))continue;
    }
    const acoustic=spec.id==='char_acoustic_volume'&&(acousticContext(normalized,hit)||/\b(?:radio|stereo|headphones|television|videos?|movies?|films?|podcasts?|audio|loudspeakers?|speakers?)\b/i.test(clause)||/\b(?:listen(?:s|ed|ing)?\s+to|hear(?:s|ing)?|heard)\b/i.test(before));
    if(spec.id==='char_acoustic_volume'&&!acoustic)continue;
    add(spec.id,{0:text.slice(hit.start,hit.end),index:hit.start},[],acoustic);
   }
  }
 }
}

// Level 2 lexical construction repair: use source action slots, not a closed
// inventory of activity/object pairs. New paths are independent of Level 1.
const knownVerbForms=new Set([...K.word_senses.filter(s=>s.pos==='verb').flatMap(s=>[s.lemma,...(s.synonyms??[]),...(s.inflections??[])]),...K.verbnet_roles.flatMap(s=>s.members??[])].filter(x=>words(x).length===1).flatMap(x=>[...morphs(x)]));
function isActionForm(token){return [...morphs(token)].some(x=>knownVerbForms.has(x));}
const unitsWord=String.raw`(?:one|two|three|four|five|six|seven|eight|nine)`;
const tensWord=String.raw`(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ]${unitsWord})?`;
const teenWord=String.raw`(?:ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)`;
const countCue=String.raw`(?:[2-9]|[1-9]\d+|${tensWord}|${teenWord}|two|three|four|five|six|seven|eight|nine|several|multiple)`;
const intervalCue=String.raw`(?:[1-9]\d*|${tensWord}|${teenWord}|${unitsWord}|few|couple of)`;
function lexicalConstructionEvidence(text,add){
 // For new single-event patterns, reject nonasserted and discontinued clauses.
 // Do not strip negation before matching. Omission/lost-location patterns have
 // their own explicit semantic negatives and never use this positive scope.
 const positive=span=>!/["“”]/.test(span)&&!/\b(?:not|never|no longer|without|doesn't|don't|didn't|isn't|wasn't|won't|can't|cannot|might|may|could|would|should|will|if|unless|used to|plans? to|hopes? to|wants? to|asked to|told to|reminded to)\b/i.test(span.replace(/[’‘]/g,"'"));
 const actionClause=(clause)=>{
  const subject=clause.match(/^\s*(?:he|she|they|i|we|my partner|our partner)\s+(?:(?:just|always|usually|sometimes|often|then|still|carefully|really|constantly)\s+)*(\w+)\b/i);
  if(!subject)return false;
  const v=norm(subject[1]);
  // Existing lexical verb forms plus an inflected verb in an explicit subject
  // slot. The fallback covers missing common verbs in the compiled lexicon.
  return !/^(?:is|are|was|were|has|have|had|be|can|will|shall|might|may|could|would|should|need|needs|wanted|wants|costs?|weighs?|measures?|equals?)$/i.test(v)&& (isActionForm(v)||/(?:s|ed|ing)$/.test(v));
 };
 const scan=(rx,id,ok=()=>true)=>{for(const m of text.matchAll(rx)){if(ok(m))add(id,m);}};
 // A repeated event is different from a count of objects or a multiplier.
 for(const m of text.matchAll(new RegExp(String.raw`\b${countCue}\s+times\b|\bevery\s+${intervalCue}\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\b`,'gi'))){
  const start=text.lastIndexOf('.',m.index-1)+1;const prefix=text.slice(start,m.index);const clause=text.slice(start).split(/[.!?;]/)[0];const suffix=text.slice(m.index+m[0].length);
  if(!positive(clause)||!actionClause(prefix)||/^\s+(?:as|more|less|larger|smaller|longer|faster|slower|the|\d)\b/i.test(suffix))continue;
  if(/\b(?:cost|price|length|size|weight|speed|area|capacity|score)\b/i.test(prefix)&&/\btimes\b/i.test(m[0]))continue;
  add('char_ordinary_recurrence',{0:m[0],index:m.index});
 }
 // A recurring relative clause tied to each object-use event, not a one-off
 // batch of items ("every bottle in the box").
 scan(/\b(?:each|every)\s+\w+(?:\s+\w+)?\s+(he|she|they|i|we)\s+(\w+)(?:\s+(?:from|with|on|in|out of))?\b/gi,'char_ordinary_recurrence',m=>{
  const subject=text.match(/^\s*(he|she|they|i|we)\b/i)?.[1];
  return positive(text)&&actionClause(text.slice(0,m.index))&&subject&&norm(subject)===norm(m[1])&&
   !/^(?:has|have|owns?|knows?|needs?|wants?|likes?|loves?|hates?|is|are|was|were|can|will|bought|had|owned)$/i.test(m[2])&&
   (isActionForm(m[2])||/s$/i.test(m[2]));
 });
 // Large fractions of a day spent on an activity provide duration evidence;
 // a bare number of minutes alone does not establish excessive duration.
 scan(/\b(?:spend(?:s|ing)?|spent|tak(?:e|es|ing)|took)\s+(?:half (?:of )?(?:the|his|her|their|my|our)\s+(?:morning|afternoon|evening|day|night)|(?:(?:practically|almost|nearly|virtually|essentially)\s+)?(?:the )?(?:whole|entire) (?:morning|afternoon|evening|day|night))\s+(\w+ing)\b/gi,'char_duration_prolonged',m=>positive(text)&&! /\b(?:enjoys?|enjoyed|relaxing|holiday|vacation)\b/i.test(text));
 // Compare an overhead activity to the activity it supports. Require a
 // known overhead class, but allow arbitrary objects and omitted pronouns.
 const overhead=/^(?:choosing|deciding|selecting|planning|preparing|organizing|arranging|researching|configuring|polishing|cleaning|washing|packing|setting)$/i;
 const execution=/^(?:eating|drinking|cooking|baking|exercising|working|playing|driving|traveling|travelling|wearing|using|watching|listening|reading|writing|building|painting|gardening|sleeping)$/i;
 scan(/\b(?:spends?|spent|spending|takes?|took|taking)\s+(?:more time|longer)\s+(\w+ing)\b[^.!?;,]{0,65}?\bthan\s+(?:actually\s+)?(\w+ing)\b/gi,'char_unnecessary_complexity',m=>positive(text)&&overhead.test(m[1])&&execution.test(m[2]));
 // Possession can precede searching. Same implicit subject and object
 // pronoun are necessary; different named objects are never inferred equal.
 scan(/\b(?:wears?|wearing|wore|holds?|holding|held|carries|carrying|carried|has)\s+(?:(?:his|her|their|my|our|the)\s+)?([\w-]+(?:\s+[\w-]+){0,2}?)\s*(?:\s+(?:on|in|around)\s+(?:(?:his|her|their|my|our|the)\s+)?[\w-]+)?\s+(?:while|when)\s+(?:still\s+)?(?:looking|searching)\s+(?:everywhere\s+)?for\s+(it|them)\b/gi,'char_search_with_possession',m=>positive(text)&&! /\b(?:and|or|someone|another|different)\b/i.test(m[1])&&! /\b(?:online|for sale|replacement|in (?:a|the) (?:catalogue|catalog|photo|picture))\b/i.test(text.slice(m.index+m[0].length)));
 // Omission can use any known action or a common phrasal-verb construction.
 // Require an explicit omitted action, not an adjective after "forget".
 scan(/\b(?:forgets?|forgot|forgetting)\s+to\s+(\w+)\b(?:\s+[^.!?;,]{1,60})?/gi,'char_omitted_action',m=>! /\b(?:might|may|could|would|should|will|if|unless|used to|never|not)\b/i.test(text)&& (isActionForm(m[1])||/^(?:put|switch|turn|plug|take|leave|bring|set|lock|unlock|close|open|start|stop|send|call|hang|store|check|save|charge|refill|replace|finish)$/i.test(m[1])));
 // Explicit failure to recall where something was placed, not a forgotten
 // task or a question about somebody else's whereabouts.
 scan(/\b(?:moves?|moved|puts?|placed?|places?|stores?|stored|hides?|hid)\s+[^.!?;,]{1,55}?\b(?:and then|then|but)\s+(?:still\s+)?(?:cannot|can['’]t|couldn['’]t|could not)\s+remember\s+where\b/gi,'char_object_lost_unknown_location',m=>! /\b(?:if|might|may|could|would|should|will|used to|never|not)\b/i.test(text.replace(/could not remember/gi,'')));
 // Explicit capacity claim followed by acquiring another of the same item.
 // Do not infer this from merely mentioning a purchase and a full shelf.
 scan(/\b(he|she|they|i)\s+(?:says?|said|claims?|claimed|insists?|insisted)\s+(?:there (?:is|was)|there['’]s)\s+no room for (?:any )?more\s+([\w-]+(?:\s+[\w-]+){0,2}?)\s+(?:but|and)\s+(?:then\s+)?(?:(he|she|they|i)\s+)?(?:comes? home with|came home with|buys?|bought|brings?|brought|gets?|got)\s+(?:another|one more)\s+(one|[\w-]+)\s*(?=[.!?;]|$)/gi,'char_claim_action_mismatch',([,speaker,item,actor,acquired])=>(!actor||norm(speaker)===norm(actor))&&(!/\b(?:if|might|may|could|would|should|will|unless|used to)\b/i.test(text))&&(norm(acquired)==='one'||[...morphs(norm(item).split(/\s+/).at(-1))].some(x=>morphs(acquired).has(x))));
 // High material quantity and physical intensity are distinct from acoustic
 // volume. Only explicit exaggerated quantity or intensity is sufficient.
 scan(/\b(?:an?\s+)?(?:enormous|excessive|ridiculous|absurd|staggering)\s+(?:amount|quantity)\s+of\s+(\w+)\b/gi,'char_explicit_excess_quantity',m=>positive(text)&&! /^(?:time|effort|work|money|energy|patience|attention|noise|stress|pressure|damage|trouble|care|interest|information|space|distance|pain|love|help|support|research)$/i.test(m[1]));
 scan(/\b(?:so\s+(?:aggressively|forcefully|violently|vigorously))\s+that\s+[^.!?;,]{0,35}\b(?:can hear|could hear)\b[^.!?;,]{1,45}\bfrom\b/gi,'char_high_physical_intensity',m=>positive(text));
}

// Narrow composition repairs: explicit source relationships, never a rank alone.
function scopedLevel2Evidence(text,add){
 const clean = t => !/["“”]/.test(t) && !/\b(?:if|unless|might|may|could|would|should|will|used to|no longer|not|never|cannot|can't|didn't|doesn't|don't)\b/i.test(t);
 const scan=(rx,id,ok=()=>true)=>{for(const m of text.matchAll(rx)){if(ok(m))add(id,m);}};
 // Explicit relative-clause coreference: the item sought is the item held by
 // the same named actor. A relative clause need not repeat the object.
 scan(/\b(he|she|they|i)\s+(?:search\w*|look\w*)\s+(?:[\w-]+\s+){0,6}?for\s+(?:(?:the|his|her|their|my)\s+)?([\w-]+(?:\s+[\w-]+){0,3}?)\s+(?:that\s+|which\s+)?(he|she|they|i)\s+(?:is|are|am|was|were)\s+(?:already\s+)?(?:holding|wearing|carrying)\s*(?=[.!?;]|$)/gi,'char_search_with_possession',m=>clean(text)&&norm(m[1])===norm(m[3])&&!/\b(?:another|spare|replacement|different)\b/i.test(m[2]));
 // The possessed object may be described with a body location first.
 scan(/\b(he|she|they|i)\s+(?:has|have|had)\s+(his|her|their|my)\s+([\w-]+(?:\s+[\w-]+){0,3}?)\s+(?:on|in|around)\s+(his|her|their|my)\s+(?:face|head|neck|hand|hands|wrist|lap|pocket)\s+(?:while|when)\s+(?:trying to find|looking for|searching for)\s+(?:it|them)\b/gi,'char_search_with_possession',m=>clean(text)&&({he:'his',she:'her',they:'their',i:'my'})[norm(m[1])]===norm(m[2])&&norm(m[2])===norm(m[4])&&!/\b(?:another|spare|replacement|different)\b/i.test(text));
 // Explicit placement contrast with an elided object after 'inside'.
 scan(/\b(?:drops?|dropped|puts?|placed?|places?|sets?|set|leaves?|left)\s+[^.!?;,]{1,55}?\s+(?:next to|beside|near|outside)\s+[^.!?;,]{1,40}?\s+(?:rather than|instead of)\s+(?:in|inside)(?:\s+it)?\s*(?=[.!?;]|$)/gi,'char_object_placement_mismatch',m=>clean(text));
 // Preparatory equipment can name the subsequent action with the base verb
 // or its inflected form. Require that explicit shared lexical stem.
 scan(/\b(?:lays? out|laid out|sets? out|set out|gathers?|gathered|gets?|got|prepares?|prepared)\s+([^.!?;,]{1,55}?)\s+(?:ready\s+)?(?:but|and)\s+(?:then\s+)?never\s+(?:starts?|started|begins?|began)\s+(\w+ing)\b/gi,'char_preparation_without_execution',m=>clean(text.replace(/\bnever\b/i,''))&&words(m[1]).some(t=>[...morphs(t.key)].some(x=>morphs(m[2]).has(x))));
 // A search location can intervene between "searching" and "for it".
 // Require a single possessed referent and the same implicit subject.
 scan(/\b(?:holds?|holding|held|wears?|wearing|wore|carries|carrying|carried)\s+(?:(?:his|her|their|my|our|the)\s+)?([\w-]+(?:\s+[\w-]+){0,3}?)\s+(?:while|when)\s+(?:still\s+)?(?:looking|searching)\s+(?:through|inside|in|under|around)\s+(?:(?:his|her|their|my|our|the|a)\s+)?[\w-]+(?:\s+[\w-]+){0,2}?\s+for\s+(it|them)\b/gi,'char_search_with_possession',m=>clean(text)&&!/\b(?:and|or|someone|another|different)\b/i.test(m[1])&&!/\b(?:replacement|spare|another|online|for sale)\b/i.test(text));
 // Continuous repeated output is licensed by a real action + "same" + no stop.
 scan(/\b(\w+ing)\s+(?:the\s+)?same\s+([\w-]+(?:\s+[\w-]+){0,2}?)\s+without stopping\b/gi,'char_ordinary_recurrence',m=>clean(text.replace(/without stopping/gi,''))&&(isActionForm(m[1])||/^(?:humming|singing|whistling|tapping|playing|repeating)$/i.test(m[1])));
 // The explicitly stated long fraction of a named day is a duration cue.
 scan(/\b(?:spends?|spent|spending)\s+most of\s+(?:the\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|day|night)\s+(\w+ing)\b/gi,'char_duration_prolonged',m=>clean(text)&&! /\b(?:enjoys?|enjoyed|relaxing|holiday|vacation|planned|wanted|needed)\b/i.test(text));
 // Explicit preparatory time relative to the runtime of the selected activity.
 const durationNumber = t => ({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,sixty:60})[norm(t)]??Number(t);
 const minutes=(n,u)=>durationNumber(n)*(/^hour/i.test(u)?60:1);
 scan(/\b(?:spends?|spent|spending|takes?|took)\s+(\w+)\s+(minutes?|hours?)\s+(?:choosing|selecting|picking|deciding on)\s+(?:an?\s+|the\s+)?(\w+)[- ](minute|hour)\s+(?:[\w-]+\s+){0,2}(?:video|workout|exercise|song|clip|recording|episode|tutorial)\b/gi,'char_unnecessary_complexity',m=>clean(text)&&minutes(m[1],m[2])>2*minutes(m[3],m[4])&&minutes(m[3],m[4])>0);
 // Photography is a canonical action in the knowledge bundle. Comparison
 // to consuming the very same item supplies the explicit overhead relation.
 const photograph=K.concepts.find(c=>c.id==='c_pg_mvp_photograph');
 const photoForms=new Set([photograph?.canonicalName,...(photograph?.inflections??[]),...(photograph?.synonyms??[])].filter(Boolean).flatMap(x=>[...morphs(x)]));
 scan(/\b(?:spends?|spent|spending|takes?|took)\s+(?:more time|longer)\s+(\w+ing)\s+(?:(?:his|her|their|my|the)\s+)?[\w-]+(?:\s+[\w-]+){0,2}?\s+than\s+(?:actually\s+)?(?:eating|drinking)\s+(?:it|them)\b/gi,'char_unnecessary_complexity',m=>clean(text)&&[...morphs(m[1])].some(x=>photoForms.has(x)));
}
// Do not turn a single explicitly justified retry into a recurring annoyance.
function justifiedSingleRetry(text,fact){
 if(!['char_ordinary_recurrence','char_excessive_repetition'].includes(fact.source_record))return false;
 for(const m of text.matchAll(/\b(?:twice|two times)\b[^.!?;]{0,20}\b(?:because|as|since)\s+(?:the\s+)?first\s+(?:[\w-]+\s+){0,3}(?:was|got|had been)\s+(?:interrupted|cut short|incomplete|unsuccessful)\b/gi)){
  const end=m.index+m[0].length; if(fact.source_span?.start>=m.index&&fact.source_span?.end<=end)return true;
 }
 // A single repeat because the prior result remains unfinished is a
 // justified retry, rather than a habitual annoyance.
 for(const m of text.matchAll(/\b(?:twice|two times)\b[^.!?;]{0,20}\b(?:because|as|since)\s+(?:it|they|the\s+[\w-]+)\s+(?:was|were|is|are)\s+still\s+(?:dirty|wet|incomplete|unfinished|blocked|stuck|unclear|not working|not clean)\b/gi)){
  if(fact.source_span?.start>=m.index&&fact.source_span?.end<=m.index+m[0].length)return true;
 }
 return false;
}
function additionalLevel2Facts(text){
 const facts=[];
 function add(id,match,extra=[],confirmedAcoustic=false){
  const record=shared.get(id);
  const conditions=[...record.executable_compatibility.all_of,...extra];
  const span={start:match.index,end:match.index+match[0].length,text:match[0]};
  // A positive omission is not licensed by “didn't forget” or “never failed”.
  const prefix=text.slice(0,span.start).split(/[.!?;,]/).at(-1);
  if(/\b(?:not|never|no|cannot|can['’]t|didn['’]t|doesn['’]t|don['’]t)\b[^.!?;,]{0,55}$/i.test(prefix))return;
  if(/\b(?:if|unless|suppose|what if)\b/i.test(text.split(/[.!?;]/)[0]))return;
  if(/[“”"]/.test(prefix) && (prefix.match(/[“”"]/g)?.length??0)%2===1)return;
  if(id==='char_repetition_without_progress' && !repeatedCue.test(span.text))return;
  for(const condition of conditions){
   const hearingConsequence=id==='char_acoustic_volume' && (confirmedAcoustic||/\bhear\b/i.test(span.text));
   const status=statusOf(text,span,condition,hearingConsequence);
   if(status.ok)facts.push(factFrom(condition,span,id,id,{origin:'level2_compatible_source_phrase',status_reason:status.reason}));
  }
 }
 scopedLevel2Evidence(text,add);
 lexicalConstructionEvidence(text,add);
 constructionEvidence(text,add);
 modifierLexicalEvidence(text,add);
 for(const [id,patterns] of Object.entries(newLevel2Patterns)){
  for(const pattern of patterns)for(const match of text.matchAll(pattern))add(id,match);
 }
 for(const match of text.matchAll(countedPreparation)){
  const [,,object,,requiredObject]=match;
  if(itemCount(match[1])<=itemCount(match[3]))continue;
  if(requiredObject&&!['anyway','anymore'].includes(norm(requiredObject))&&![...morphs(object)].some(x=>morphs(requiredObject).has(x)))continue;
  add('char_disproportionate_preparation',match);
 }
 for(const match of text.matchAll(oppositeAction)){
  if(morphs(match[2]).has(norm(match[1])))add('char_claim_action_mismatch',match);
 }
 for(const match of text.matchAll(repeatCount)){
  const clause=text.slice(0,match.index).split(/[.!?;,]/).at(-1);
  if(/\b(?:score|price|length|size|weight|speed)\s+(?:was|is|of)\s*$/i.test(clause))continue;
  const periodic=/^\s+(?:a|per|each|every)\s+(?:day|week|night|morning|hour|month)\b/i.test(text.slice(match.index+match[0].length));
  if(periodic||repetitiveAction.test(clause))add('char_ordinary_recurrence',match);
 }
 return facts;
}

// Use existing compatibility conditions for each added visual recommendation.
// Keep the verified compiled bundle intact.
const level2Vocabulary = {
 char_excessive_repetition:'stuck on repeat',
 char_high_physical_intensity:'going full force',
 char_unnecessary_complexity:'overkill',
 char_omitted_action:'unfinished business',
 char_preparation_without_execution:'ready set wait',
 char_disproportionate_preparation:'overpacking',
 char_repetition_without_progress:'stuck in a loop',
};
const lookupSource={
 ...AB,
 sharedRecords:AB.sharedRecords.map(record=>{
  const query=level2Vocabulary[record.id];
  if(!query||record.l2?.length)return record;
  return {...record,l2:[{query,level:2,recommendation_type:'visual_reaction',review_status:'provisional',executable_compatibility:record.executable_compatibility}]};
 }),
};
function isLevel2Evidence(fact){
 const cue=norm(fact.matched_variant);
 // Some compiled examples encode an illustrative count as if it were a
 // requirement. Keep those facts available to the frozen Level 1 path only.
 if(fact.source_record==='char_excessive_repetition'&&['for the fifth time','six alarms'].includes(cue))return false;
 if(fact.source_record==='char_duration_prolonged'&&cue==='forty-five minutes')return false;
 if(fact.source_record==='char_disproportionate_preparation'&&['five outfits for one night','huge bag for a short visit'].includes(cue))return false;
 return true;
}
const lookupLevel2=createLookup(lookupSource);
const level2Records=new Map(lookupSource.sharedRecords.map(record=>[record.id,record]));

function familyEvidence(text,ranked){
 const selected=[],traces=[];
 for(const candidate of ranked.slice(0,8)){
  const f=candidate.document.raw;const fields=candidate.document.fields.filter(x=>['variation','meaning'].includes(x.name));let matched=null;
  for(const field of fields){for(const value of field.values){if(words(value).filter(w=>w.key.length>2&&!STOP.has(w.key)).length<2)continue;const span=phraseOccurrences(text,value)[0];if(span){matched={variant:value,span};break;}}if(matched)break;}
  if(matched){const fact=factFrom(['selected_situation_family',f.family_id],matched.span,f.id,matched.variant,{origin:'exact_compiled_family_variant'});selected.push({id:f.family_id,fact});traces.push({record_id:f.family_id,rank:candidate.score,activated:true,matched_variant:matched.variant,source_span:{start:matched.span.start,end:matched.span.end,text:matched.span.text},conditions_passed:[['selected_situation_family',f.family_id]]});}
  else traces.push({record_id:f.family_id,rank:candidate.score,activated:false,reason:'rank is candidate evidence only; no canonical family phrase/variation matched a source span'});
 }
 return {selected,traces};
}
function splitSegments(text){
 const re=/\s*([;]|\b(?:but|then|while|before|after|because|so|although|though|yet|instead of|rather than)\b)\s*/ig;const out=[];let start=0,connector='';
 for(const m of text.matchAll(re)){const at=m.index??0;const phrase=text.slice(start,at).trim();if(phrase)out.push({text:phrase,start:text.indexOf(phrase,start),end:at,connector});connector=m[1].toLowerCase();start=at+m[0].length;}
 const tail=text.slice(start).trim();if(tail)out.push({text:tail,start:text.indexOf(tail,start),end:text.indexOf(tail,start)+tail.length,connector});return out.length?out:[{text,start:0,end:text.length,connector:''}];
}
function sourcePhrase(text,span){
 const source=text.slice(span.start,span.end);const ws=words(source).map(x=>({...x,start:x.start+span.start,end:x.end+span.start}));
 const retained=ws.filter((w,i)=>!['a','an','the'].includes(w.key)||i>0&&text.slice(ws[i-1].end,w.start)==='-');
 const first=retained.findIndex(w=>!['my','partner','their','they','he','she','i','we','our','and','or','but','then'].includes(w.key));
 const chosen=(first<0?[]:retained.slice(first)).map(w=>({w}));
 let phrase='';
 for(const [i,{w}] of chosen.entries()){
  const gap=i?text.slice(chosen[i-1].w.end,w.start):'';
  phrase+=(i?(/^[‐‑-]$/.test(gap)?gap:' '):'')+w.surface;
 }
 const keptSpans=chosen.map(x=>({text:x.w.surface,start:x.w.start,end:x.w.end}));return {query:phrase,source_span:{start:span.start,end:span.end,text:source},token_spans:keptSpans};
}
function directLevel1(text,rankedFamilies,rankedShared,evidence){
 const weights=new Map();
 for(const [ranked,scale] of [[rankedFamilies,1.4],[rankedShared,1.2]])for(const [i,d] of ranked.slice(0,5).entries()){
  const rankWeight=scale/(1+i*.25);for(const field of d.document.fields){if(!['meaning','variation','activity','object','characteristic','concept'].includes(field.name))continue;for(const value of field.values)for(const w of words(value)){if(!STOP.has(w.key)&&w.key.length>2)weights.set(w.key,(weights.get(w.key)??0)+rankWeight*field.weight);}}
 }
 for(const f of evidence.facts)for(const w of words(f.sourceText))weights.set(w.key,(weights.get(w.key)??0)+2.5);
 const segments=splitSegments(text);const candidates=segments.map(s=>({span:{start:s.start,end:s.end},connector:s.connector,form:'single'}));
 for(let i=1;i<segments.length;i++){const a=segments[i-1],b=segments[i];const start=a.start,end=b.end;candidates.push({span:{start,end},connector:b.connector||'and',form:'paired'});}
 candidates.push({span:{start:0,end:text.length},connector:'',form:'whole'});
 const scopeSensitive=/\b(?:if|might|may|could|would|should|not|never|without|said|saying|instead|rather)\b|\b[a-z]+n['’]t\b/i.test(text);
 // A completed main clause can stand alone before supplementary reported speech.
 const report=text.match(/\bafter\s+(?:saying|remarking|telling)\b/i);
 if(report?.index>0)candidates.push({span:{start:0,end:report.index},connector:'',form:'main'});
 for(const f of evidence.facts){
  if(f.value==='action_before_response'&&f.origin==='linked_pg_action_before_response_construction'&&/\bwithout waiting\b/i.test(f.sourceText))
   candidates.push({span:f.source_span,connector:'',form:'main'});
 }
 const options=candidates.filter(c=>!scopeSensitive||['whole','main'].includes(c.form)).map(c=>{const src=words(text.slice(c.span.start,c.span.end));const content=src.filter(w=>!STOP.has(w.key)||DIRECT_KEEP.has(w.key));const query=sourcePhrase(text,c.span);const score=content.reduce((n,w)=>n+(weights.get(w.key)??0)+(w.key.length>3?.3:0),0)+(c.form==='paired'?3:0)+(c.form==='whole'?-1:0)+(c.form==='main'?40:0)+(c.connector&&c.connector!=='and'?1:0)-Math.max(0,content.length-9)*6;return {...c,...query,score:Number(score.toFixed(3)),word_count:words(query.query).length};}).filter(x=>x.query&&x.word_count>=2&&x.word_count<=19);
 options.sort((a,b)=>b.score-a.score||a.word_count-b.word_count||a.query.localeCompare(b.query));
 const chosen=[];for(const c of options){if(chosen.every(x=>norm(x.query)!==norm(c.query))){chosen.push(c);if(chosen.length===1)break;}}
 return chosen.map(x=>({query:x.query,level:1,kind:'direct_source_phrase',factual_claim:false,evidence:{source_span:x.source_span,token_spans:x.token_spans,knowledge_retrieval_used_as_soft_ranking:true,knowledge_facts_required:false},score:x.score}));
}
function compatibleContextEvidence(text,recordEvidence){
 const out=[];for(const r of AB.sharedRecords){for(const l2 of r.l2??[]){const base=new Set((r.executable_compatibility?.all_of??r.requires??[]).map(x=>x.join('=')));for(const c of l2.executable_compatibility?.all_of??l2.requires??[]){if(base.has(c.join('=')))continue;for(const ev of recordEvidence.filter(x=>x.record_id===r.id)){const span=(["char_container_empty_returned","char_resource_low_deferred_action"].includes(r.id)&&ev.variant===r.id)?{...ev.source_span,origin:"compatible_source_phrase"}:supplementalContext(text,c,r,ev.source_span);if(!span)continue;const status=statusOf(text,span,c);if(status.ok)out.push(factFrom(c,span,r.id,ev.variant,{origin:span.origin??'explicit_context_signature',status_reason:status.reason}));}}}}
 return out;
}
function uniqueFacts(facts){const m=new Map();for(const f of facts){const key=[f.type,f.value,f.source_span?.start,f.source_span?.end,f.source_record].join('|');if(!m.has(key))m.set(key,f);}return [...m.values()];}

// Flexible visual retrieval. Evidence groups are independent lexical anchors,
// not asserted semantic facts. No exact sentence, family or typed fact required.
// A card's essential groups cannot be compensated by optional signals.
// AI-authored, provisional visual vocabulary; no model at runtime.
const visualCards = [
 {id:'continuous_activity',record:'char_ordinary_recurrence',query:'stuck on repeat',groups:[['without a break','without pause','without stopping','nonstop','continuously','over and over','on repeat'],['tap','drum','hum','whistle','sing','talk','click','press','knock','repeat','check','pace','bounce','refresh','play','ring','scratch']],min:2,allowWithout:true},
 {id:'prolonged_daypart',record:'char_duration_prolonged',query:'one eternity later',groups:[['spend','take','need'],['whole','entire','most of','half','virtually all'],['morning','afternoon','evening','day','weekend','Sunday','Saturday','Monday','Tuesday','Wednesday','Thursday','Friday'],['sort','choose','arrange','clean','polish','untangle','decide','select','reorganize','prepare','search','peel','fold','wrap','rearrange']],min:4},
 {id:'prolonged_explicit',record:'char_duration_prolonged',query:'one eternity later',groups:[['absurd','ridiculous','unbelievable','enormous','inordinate','excessive','forever','ages'],['time','hours','eternity','forever','ages'],['spend','take','need','wait']],min:3},
 {id:'prep_longer',record:'char_unnecessary_complexity',query:'overkill',groups:[['spend','take'],['longer','more time'],['than'],['choose','select','photograph','arrange','sharpen','prepare','plan','organize','pack','set up','wash','clean','decorate','adjust'],['eat','draw','exercise','watch','listen','cook','drive','travel','play','write','use','read','work','paint']],min:5,ordered:true},
 {id:'excess_food',record:'char_explicit_excess_quantity',query:'food overload',groups:[['too much','excessive','ridiculous','enormous','absurd','way too much','mountain of'],['amount','quantity','too much','mountain of'],['pour','spread','add','put','squeeze','pile','sprinkle','cover'],['cheese','butter','sauce','cream','milk','sugar','salt','ketchup','mayonnaise','topping','dressing','syrup']],min:4},
 {id:'excess_cleaner',record:'char_explicit_excess_quantity',query:'soap suds everywhere',groups:[['too much','excessive','ridiculous','enormous','absurd'],['pour','add','squeeze','use'],['detergent','soap','washing up liquid','shampoo','dish soap']],min:3},
 {id:'retained_device',record:'char_appliance_active_state_retained',query:'power bill reaction',groups:[['leave','keep','forget'],['running','on','playing'],['heater','fan','extractor','television','tv','radio','light','lamp','air conditioner','music','speaker'],['walk out','leave the room','leave the house','leave home','empty room','everyone has left','after leaving','after walking out']],min:4},
 {id:'unfinished_return',record:'char_object_placement_mismatch',query:'so close yet so far',groups:[['put','leave','drop','pile','place','set'],['next to','beside','on top of','outside','near'],['instead of','rather than'],['inside','in it','in the','hang it','hanging','into']],min:4},
 {id:'unfinished_replacement',record:'char_omitted_action',query:'so close yet so far',groups:[['fresh','new','replacement','spare'],['empty','used up','finished'],['on top of','next to','beside'],['holder','dispenser','rack','stand','container']],min:4},
 {id:'borrow_return_omitted',record:'char_omitted_action',query:'lost and found',groups:[['borrow','take','use'],['never','forget'],['return','put back','bring back','puts them back','put it back']],min:3,allowOmission:true},
 {id:'perishable_forgotten',record:'char_omitted_action',query:'forgotten food in the fridge',groups:[['buy','bring home','put','store'],['forget'],['go bad','spoil','rot','expire','mold','mould'],['food','vegetable','fruit','milk','leftover','bread','cheese','meat','salad']],min:4},
 {id:'instruction_after_error',record:'char_unnecessary_complexity',query:'instructions unclear',groups:[['read','check','look at','consult'],['instruction','manual','directions'],['after','only then','then'],['incorrectly','wrong','mistake','backwards','upside down','failed']],min:4},
 {id:'obstacle_in_path',record:'char_obstruction_shared_path',query:'obstacle course',groups:[['leave','put','place','park','drop','stand','pile'],['middle of','blocking','across','in the way'],['hallway','doorway','corridor','walkway','stairs','entrance','path','aisle','passage']],min:3},
 {id:'footprint_trail',record:'char_cleanup_residue_on_shared_surface',query:'follow the footprints',groups:[['wet','muddy','dirty'],['footprints','footprint','tracks','footmarks','shoe prints'],['trail','throughout','everywhere','across','all over']],min:3},
 {id:'mud_inside',record:'char_cleanup_residue_on_shared_surface',query:'muddy footprints',groups:[['muddy','dirty','mud covered'],['boots','shoes','feet'],['bedroom','living room','carpet','sofa','bed'],['walk','step','enter','come in','wear']],min:4},
 {id:'opposing_thermal_actions',record:'char_unexpected_preference_outcome',query:'heating the outdoors',groups:[['open'],['window','door'],['heating','heater','radiator','heat'],['running','on','while','at the same time']],min:4},
 {id:'story_end_first',record:'char_action_before_response',query:'spoiler alert',groups:[['read','look at','watch','skip to','jump to'],['final page','last page','ending','last chapter','final scene','last episode'],['before','first'],['start','begin','first page','first chapter','first episode','rest','beginning']],min:4},
 {id:'unusual_clothing_layer',record:'char_unexpected_preference_outcome',query:'unexpected outfit',groups:[['wear','put on'],['bathrobe','pyjamas','pajamas','nightgown','dressing gown','slippers'],['over','with','on top of'],['outdoor clothes','street clothes','work clothes','suit','coat','jeans','formal clothes']],min:4},
 {id:'one_piece_left',record:'char_low_container_residue',query:'last bite dilemma',groups:[['leave','keep'],['one','last','single','tiny'],['piece','bite','crumb','drop','sip'],['chocolate','biscuit','cookie','cake','snack','candy','sweet'],['packet','box','bag','wrapper','tin','container']],min:5},
 {id:'act_then_consult',record:'char_action_before_response',query:'act first ask later',groups:[['move','change','rearrange','book','choose','buy','order','paint'],['before'],['ask','check','consult'],['whether','if I','if we','if you','agree','like','approval','permission']],min:4,allowConsultIf:true},
 {id:'food_components_first',record:'char_selective_consumption',query:'deconstructed food',groups:[['eat','pick off','remove','take off'],['topping','filling','crust','icing','cheese','sauce'],['before','first'],['bread','base','rest','cake','pizza','sandwich','bun']],min:4},
 {id:'list_left_home',record:'char_omitted_action',query:'shopping without a list',groups:[['shopping list','grocery list','list of groceries'],['write','make','prepare'],['leave','forget'],['at home','on the counter','on the kitchen table','on the fridge']],min:4},
 {id:'many_photos_one_subject',record:'char_excessive_repetition',query:'food photoshoot',groups:[['photo','photograph','picture','snapshot'],['dozens','hundreds','too many','over and over','every angle'],['meal','sandwich','food','dinner','breakfast','lunch','plate','cake']],min:3},
 {id:'explicit_comparison_drink',record:'char_high_physical_intensity',query:'cocktail shaker',groups:[['shake','shaking'],['like','as if','as though'],['cocktail','bartender','martini']],min:3,allowAsIf:true},
 {id:'explicit_comparison_polish',record:'char_selective_precision',query:'car detailing',groups:[['clean','polish','wipe','scrub'],['like','as if','as though'],['car','vehicle','sports car','luxury car']],min:3,allowAsIf:true},
 {id:'choice_veto',record:'char_self_choice_inconsistency',query:'decision paralysis',groups:[['ask','tell','want'],['choose','pick','decide','suggest'],['reject','veto','refuse','turn down'],['everything','every option','all suggestions','every suggestion','every choice']],min:4},
 {id:'unneeded_trips',record:'char_unnecessary_complexity',query:'endless trips',groups:[['carry','bring','take','move'],['one item at a time','one by one','one thing at a time','one bag at a time'],['upstairs','downstairs','back and forth','from the car','to the car','groceries','shopping']],min:3},
 {id:'interrupt_focus',record:'char_interruption_during_focus',query:'lost the train of thought',groups:[['read aloud','read messages aloud','talk','ask','sing','play music'],['while','during','when'],['concentrate','focus','study','read','work','write'],['trying to','attempting to','in the middle of']],min:4},
 {id:'unconsumed_acquisition',record:'char_disproportionate_preparation',query:'shopping overload',groups:[['buy','carry','pack','collect'],['too many','more than','enormous','huge','dozens'],['never use','never wear','never need','could ever use','do not use','does not use'],['bag','notebook','clothes','shoes','outfit','things','stuff','supplies']],min:4,allowOmission:true},
 {id:'contradict_capacity',record:'char_claim_action_mismatch',query:'expectations vs reality',groups:[['say','claim','insist','announce'],['enough','no room','no space'],['come home','return','buy','bring home'],['more','another','additional','extra','one more','two more']],min:4,allowCapacity:true},
 {id:'different_methods',record:'char_preference_difference',query:'two different styles',groups:[['prefer','rather','like'],['but','although','even though','while','whereas'],['cut','slice','arrange','fold','prepare','make'],['diagonal','rectangular','rectangle','square','straight','round','different']],min:4},
 {id:'quantity_utensils',record:'char_unnecessary_complexity',query:'kitchen utensil overload',groups:[['use','take','get'],['different','new','separate','fresh'],['spoon','fork','knife','cup','bowl','pan','plate'],['every ingredient','each ingredient','every time','each time']],min:4},
 {id:'open_left_behind',record:'char_omitted_action',query:'unfinished business',groups:[['leave'],['slightly open','wide open','half open','ajar'],['every','all','always','constantly'],['drawer','cupboard','wardrobe','cabinet','door']],min:4}
];
// Matching uses normalized inflections and article-insensitive phrase tokens.
// Source spans are retained; optional evidence cannot override missing anchors.
function visualAnchor(text, alternatives, from=0, to=text.length, chronological=false){
 const ts=words(text).filter(w=>!['a','an','the'].includes(w.key));
 let best=null;
 for(const a of alternatives){const pat=words(a).filter(w=>!['a','an','the'].includes(w.key));if(!pat.length)continue;
  for(let i=0;i+pat.length<=ts.length;i++){
   if(!pat.every((p,j)=>[...morphs(p.key)].some(k=>morphs(ts[i+j].key).has(k))))continue;
   const start=ts[i].start,end=ts[i+pat.length-1].end;
   if(start<from||end>to)continue;
   if(!best||(chronological?(end<best.end||end===best.end&&pat.length>best.tokenCount):(pat.length>best.tokenCount||pat.length===best.tokenCount&&start<best.start)))best={anchor:a,start,end,text:text.slice(start,end),tokenCount:pat.length};
  }
 }
 return best;
}
function visualScopeAllowed(text,card){
 let t=norm(text);
 if(/[?]|[“”"]/.test(t)||/\b(?:might|may|could|would|should|perhaps|maybe|suppose|imagine|planned|planning to|hopes? to|intends? to)\b/.test(t))return false;
 if(/\b(?:asked|told|requested|reminded|wants?)\b[^.!?;]{0,40}\bto\b/.test(t)&&card.id!=='choice_veto')return false;
 if(card.allowWithout)t=t.replace(/\bwithout\s+(?:a\s+)?(?:break|pause|stopping)\b/g,'');
 if(card.allowOmission)t=t.replace(/\bnever\s+(?:put(?:s)?\s+(?:them|it)\s+back|return\w*|bring\w*\s+(?:them|it)\s+back|use\w*|wear\w*|need\w*)\b|\bdo(?:es)?\s+not\s+use\b/g,'');
 if(card.allowCapacity)t=t.replace(/\bno\s+(?:room|space)\b/g,'');
 if(card.allowConsultIf)t=t.replace(/\bif\s+(?:i|we|you)\b/g,'whether');
 if(card.allowAsIf)t=t.replace(/\bas\s+if\b/g,'like');
 if(/\b(?:if|unless|not|never|no|without|cannot|no longer|used to)\b|\b\w+n['’]t\b/.test(t))return false;
 if(/\b(?:because|due to|in order to|so that|as needed|on purpose)\b/.test(t))return false;
 return true;
}
function flexibleVisualRetrieval(text,level1,rankings){
 // L1 is a lexical aid, never an assertion. Every anchor must also exist in
 // the original expression; the full source controls polarity and scope.
 const l1Text=level1.map(x=>x.query).join(' '),results=[];
 for(const card of visualCards){
  if(!visualScopeAllowed(text,card))continue;
  const matched=card.groups.map(g=>visualAnchor(text,g));
  const orders={unfinished_return:[0,1,2,3],unfinished_replacement:[0,2,1,3],act_then_consult:[0,1,2,3],food_components_first:[0,1,2,3],story_end_first:[0,1,2,3],instruction_after_error:[0,1,2,3],contradict_capacity:[0,1,2,3]};
  if(orders[card.id]){
   let cursor=0;
   for(const i of orders[card.id]){matched[i]=visualAnchor(text,card.groups[i],cursor,text.length,true);if(!matched[i])break;cursor=matched[i].end;}
  }
  if(card.ordered&&matched[2]){
   matched[3]=visualAnchor(text,card.groups[3],0,matched[2].start);
   matched[4]=visualAnchor(text,card.groups[4],matched[2].end);
  }
  if(matched.filter(Boolean).length<card.min)continue;
  // Comparative card requires activities on the proper side of 'than'.
  if(card.ordered&&!(matched[3].end<=matched[2].start&&matched[4].start>=matched[2].end))continue;
  const evidence=matched.filter(Boolean);
  // Preserve direction for relation-dependent cards. Co-occurring words alone
  // cannot establish actor identity, chronology, or placement direction.
  const before=(a,b)=>matched[a]&&matched[b]&&matched[a].end<=matched[b].start;
  if(card.id==='unfinished_return'&&!before(1,2))continue;
  if(card.id==='unfinished_return'&&!before(2,3))continue;
  if(card.id==='unfinished_replacement'&&!(before(0,2)&&before(2,1)&&before(1,3)))continue;
  if(card.id==='act_then_consult'&&!(before(0,1)&&before(1,2)))continue;
  if(card.id==='food_components_first'&&!(before(0,1)&&before(1,2)&&before(2,3)))continue;
  if(card.id==='story_end_first'&&!(before(0,1)&&before(1,2)&&before(2,3)))continue;
  if(card.id==='instruction_after_error'&&!(before(0,1)&&before(1,2)&&before(2,3)))continue;
  if(card.id==='footprint_trail'&&/\b(?:clean|cleaned|cleans|cleaning|wipe|wipes|wiped|wiping|remove|removes|removed|removing|mop|mops|mopped|mopping)\b/i.test(text))continue;
  if(card.id==='contradict_capacity'&&!(before(0,1)&&before(1,2)&&before(2,3)))continue;
  if(card.id==='contradict_capacity'||card.id==='prep_longer'){
   const actor=text.match(/^\s*(he|she|i|we|they)\b/i)?.[1]?.toLowerCase();
   const tail=text.slice(matched[card.id==='prep_longer'?2:1].end);
   if(actor&&[...tail.matchAll(/\b(?:and|but|then|while|than)\s+(he|she|i|we|they)\b/gi)].some(m=>m[1].toLowerCase()!==actor))continue;
   if(actor&&card.id==='prep_longer'&&/^\s*(he|she|i|we|they)\b/i.test(tail)&&tail.trim().split(/\s+/)[0].toLowerCase()!==actor)continue;
  }
  const span=text.slice(Math.min(...evidence.map(e=>e.start)),Math.max(...evidence.map(e=>e.end)));
  if(/[.!?;]\s+/.test(span))continue;
  const l1Support=card.groups.filter(g=>visualAnchor(l1Text,g)).length;
  const contextSupport=rankings.shared.slice(0,5).some(r=>r.id===card.record);
  // Optional evidence improves ranking, but does not invent a missing fact.
  const score=70+Math.min(15,3*l1Support)+(contextSupport?5:0);
  results.push({query:card.query,level:2,kind:'visual_association',source_record:card.record,source_records:[card.record],review_status:'provisional',factual_claim:false,supporting_facts:[],source_spans:evidence.map(e=>({start:e.start,end:e.end})),association_evidence:evidence,association_id:card.id,association_score:score,origin:'flexible_visual_retrieval'});
 }
 return results.sort((a,b)=>b.association_score-a.association_score||a.association_id.localeCompare(b.association_id));
}

// Second search uses only source words; no Level 2 profiles or typed facts.
// Search phrases, not behavioural inference. Only the original source words
// are used, with transparent removal of articles and subject/possessive words.
// This path does not require any recognized characteristic or association.
function directAlternativeSearch(text,level1){
 // Do not turn negated, hypothetical, reported or explicitly justified acts
 // into affirmative standalone search phrases. Level 1 remains available.
 if(/\b(?:might|may|could|would|should|perhaps|maybe|suppose|imagine|if|unless|no longer|not|never|cannot|used to|because|due to|so that|in order to|as needed|says?|said|claims?|promises?|promised|asked|told)\b|\b\w+n['’]t\b|\?\s*$/i.test(text))return [];
 const source=words(text);
 const omit=new Set('a an the he she they i we you my your his her our their its me us just really actually simply even very quite practically absolutely'.split(' '));
 const glue=new Set('of to in on at by from with it them this that which who is are was were be been being for into onto beside near through during around over under as and or but then while before after when whenever although though than'.split(' '));
 const pronouns=new Set('it them this that him her me us you they he she we i something everything someone anything one ones'.split(' '));
 const edge=new Set([...glue,...pronouns,'only','right','own']);
 const content=ts=>ts.filter(w=>!glue.has(w.key)&&!omit.has(w.key)&&!pronouns.has(w.key));
 const signature=ts=>content(ts).map(w=>w.key).join(' ');
 const l1keys=new Set(level1.map(q=>signature(words(q.query))));
 const l1terms=new Set(level1.flatMap(q=>content(words(q.query)).map(w=>w.key)));
 const seen=new Set(), candidates=[];
 const render=ts=>ts.map((w,i)=>(i&&/^[‐‑-]$/.test(text.slice(ts[i-1].end,w.start))?'-':i?' ':'')+w.surface).join('');
 const add=(raw,strategy,base)=>{
  const ts=raw.filter(w=>!omit.has(w.key));
  while(ts.length&&edge.has(ts[0].key))ts.shift();
  while(ts.length&&edge.has(ts.at(-1).key))ts.pop();
  const terms=content(ts),sig=signature(ts);
  if(terms.length<2||terms.length>6||ts.length>9||l1keys.has(sig)||seen.has(sig))return;
  if(/\b(?:it|them|this|that|something|everything|someone|anything|whether)\b/i.test(render(ts)))return;
  if(/^(?:gets? upset|gets? annoyed|feels? |getting back|can barely |have driven|has driven|have been|has been|trying |need |complains? |insists? |starts?$|recipe goes wrong)/i.test(render(ts)))return;
  if(/^(?:can|could|will|would|has|have|had|is|are|was|were|be|been)\b/i.test(render(ts)))return;
  // Avoid fragments ending in verbs such as "clothes need" or empty clauses.
  if(/\b(?:using|containing|including|straight|directly|gets?|feels?|needs?|tries?|starts?|begins?|wants?|complains?|decides?|knows?|owns?|does?|doing|uses?|makes?|puts?|leaves?|takes?|starts?|gets?|has|have|had|can|will)\s*$/i.test(render(ts)))return;
  const novel=terms.filter(w=>!l1terms.has(w.key)).length;
  const score=base+Math.min(novel,2)*2-Math.abs(terms.length-4)*.8-(ts.length-terms.length)*.35;
  seen.add(sig);candidates.push({query:render(ts),level:2,kind:'direct_alternative_search',origin:'source_query_expansion',factual_claim:false,review_status:'provisional',source_spans:ts.map(w=>({start:w.start,end:w.end})),query_strategy:strategy,score});
 };
 // Split on visible conjunctions, comparisons, and explicit clause boundaries.
 // Source order is preserved within each candidate; no invented synonyms.
 const boundaries=[...text.matchAll(/\b(?:and|but|then|while|when|whenever|before|after|although|even though|though|instead of|rather than|than|to decide|to see|to find out|to (?=\p{L}+\b))\b|[,;]/giu)];
 let start=0;const clauses=[];let connector="";const connectors=[];
 for(const m of boundaries){const end=m.index; if(end>start){clauses.push(source.filter(w=>w.start>=start&&w.end<=end));connectors.push(connector);}connector=m[0].trim().toLowerCase();start=end+m[0].length;}
 clauses.push(source.filter(w=>w.start>=start));connectors.push(connector);
 for(const [i,clause] of clauses.entries()){
  if(!clause.length)continue;
  // Full action or descriptive clause gets preference over arbitrary fragments.
  add(clause,i?'secondary_clause':'primary_clause',i?(['and','but','then'].includes(connectors[i])?15:13):15);
  const cuts=clause.map((w,j)=>j>0&&['in','on','at','with','from','into','onto','through','during','around','over','under','for','beside','near','by','as'].includes(w.key)?j:-1).filter(j=>j>0);
  if(cuts.length){add(clause.slice(0,cuts[0]),'focused_activity',12);for(let j=0;j<cuts.length;j++){const a=cuts[j]+1,b=cuts[j+1]??clause.length;add(clause.slice(a,b),'descriptive_object_or_location',10);}}
  // Explicit subject-relative modifiers: preserve a useful preceding phrase.
  for(let j=1;j<clause.length-1;j++)if(['he','she','we','they','i','you','who','which'].includes(clause[j].key)){add(clause.slice(0,j),'focused_subject_phrase',13);break;}
 }
 // A long input with no clause break can still contain a useful self-contained
 // object phrase after an article or possessive. No arbitrary n-gram slicing.
 for(let i=1;i<source.length-1;i++)if(['a','an','the','his','her','my','our','their','your'].includes(source[i].key)){
  let end=i+1;while(end<source.length&&!glue.has(source[end].key)&&!omit.has(source[end].key)&&!pronouns.has(source[end].key))end++;
  add(source.slice(i+1,end),'descriptive_object',8);
 }
 candidates.sort((a,b)=>b.score-a.score||a.query.length-b.query.length);
 // One alternate query per input, to avoid duplicate provider calls.
 return candidates.slice(0,1);
}

export function runRawInput(expression,safety){
 if(typeof expression!=='string'||!expression.trim()||expression.length>500)throw new Error('Enter a non-empty expression up to 500 characters.');
 const text=expression.trim();const safetyResult=safety??{eligible:false,reason:'safety decision unavailable; fail closed',sensitivity:'unknown',outcomeType:'respectful_reflection'};
 const rankings=rankKnowledge(text,[]);const familyTop=rankings.families.slice(0,8),sharedTop=rankings.shared.slice(0,12);
 if(!safetyResult.eligible)return {expression:text,safety:safetyResult,level1:[],level2:[],trace:{retrieval:{families:familyTop.map(x=>({id:x.id,score:x.score,matchedFields:x.matchedFields})),shared:sharedTop.map(x=>({id:x.id,score:x.score,matchedFields:x.matchedFields}))},evidence:{facts:[],recordEvidence:[],rejected:[]},conditionChecks:[],abstention:{reason:'blocked by existing PG GIF safety gate',detail:safetyResult.reason}}};
 const extracted=supportedFacts(text);const contextual=compatibleContextEvidence(text,extracted.recordEvidence);const facts=uniqueFacts([...extracted.facts,...contextual]);
 const direct=directLevel1(text,familyTop,sharedTop,{...extracted,facts});
 const level1=[];const l1seen=new Set();for(const x of direct){const k=norm(x.query);if(k&&!l1seen.has(k)){l1seen.add(k);level1.push(x);if(level1.length===3)break;}}
 // The new Level 2 does not consult the knowledge lookup or visual profiles.
 const supportedOutputs=directAlternativeSearch(text,level1);
 return {expression:text,safety:safetyResult,level1,level2:supportedOutputs,trace:{mode:'direct_source_search',retrieval:{families:familyTop.map(x=>({id:x.id,score:x.score,matchedFields:x.matchedFields,topTerms:x.matches})),shared:sharedTop.map(x=>({id:x.id,score:x.score,matchedFields:x.matchedFields,topTerms:x.matches}))},evidence:{facts,recordEvidence:extracted.recordEvidence,contextualFacts:contextual,rejected:extracted.rejected},conditionChecks:[],flexibleVisualCandidates:[],lookupAbstentions:[],recommendationQualityStatus:supportedOutputs.map(x=>({query:x.query,review_status:x.review_status})),abstention:level1.length||supportedOutputs.length?null:{reason:'no direct search phrase'},knowledge:getBundleInfo()}};
}

export function getRawOnlyBundleInfo(){return {bundle:getBundleInfo(),categories:bundle.summary.categoriesCount,families:bundle.summary.situationFamiliesCount,priorityFamilies:bundle.summary.prioritySituationFamiliesCount,sharedRecords:bundle.summary.answerBearingSharedRecordsCount};}
