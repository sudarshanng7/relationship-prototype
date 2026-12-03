import { bindSituation } from './knowledge-resolver.ts';
import { parseToCanonicalSemantics } from './semantic-parser.ts';
import { knowledgeGraphService } from './knowledge-graph-service.ts';

const MAX_QUERY_WORDS=15;
const RELATED_RELATIONS=new Set(['used_for','used_in','associated_with','compatible_target','has_state','part_of','modifies']);
const LEADING_ACTOR=/^(?:(?:my|our|their|your) partner|they|he|she|i|we|my partner and i)\s+/i;
const CONNECTOR_RE=/\s*(,|;|\b(?:as\s+if|until|unless|but|then|while|before|after|because|so|and|yet)\b)\s*/ig;
const TOKEN_RE=/[a-z0-9]+(?:['’][a-z]+)?/gi;
const PROTECTED_SENSITIVITY=new Set(['boundary_concern','serious_unsafe']);

function normalized(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');}
function tokens(s){return String(s||'').match(TOKEN_RE)||[];}
function stripActor(s){return String(s||'').trim().replace(LEADING_ACTOR,'').replace(/^[,;\s]+|[,;\s]+$/g,'').trim();}
function cleanSourcePhrase(s){return stripActor(s).replace(/[.!?]+$/g,'').replace(/\s+([,;])/g,'$1').replace(/[,;]+/g,' ').replace(/\s+/g,' ').trim();}

function sourceSegments(text){
  const segs=[];let start=0,connector='';
  for(const m of text.matchAll(CONNECTOR_RE)){
    const at=m.index??0;const phrase=text.slice(start,at).trim();
    if(phrase)segs.push({source:phrase,phrase:cleanSourcePhrase(phrase),connector});
    connector=m[1].toLowerCase();start=at+m[0].length;
  }
  const tail=text.slice(start).trim();if(tail)segs.push({source:tail,phrase:cleanSourcePhrase(tail),connector});
  if(!segs.length)segs.push({source:text,phrase:cleanSourcePhrase(text),connector:''});
  return segs;
}

function sourceTermMatches(text,bound){
  const raw=normalized(text);const terms=[];
  for(const c of bound.allConcepts||[]){
    const surface=String(c.surfaceText||'').trim();
    if(!surface||!raw.includes(normalized(surface)))continue;
    terms.push({surface,canonical:c.canonicalName,role:c.role,type:c.conceptType,confidence:c.confidence,evidenceSource:c.evidenceSource,usedCanonical:false});
  }
  return terms;
}

function sourceModifiers(text,bound){
  const raw=normalized(text);const out=[];
  for(const m of bound.modifiers||[]){
    const phrase=String(m.evidence||'').trim();
    if(phrase&&raw.includes(normalized(phrase)))out.push({phrase,category:m.category,targetRole:m.targetRole,source:'resolver_modifier_evidence'});
  }
  const patterns=[
    ['negation',/\b(?:not|never|no|without|hardly)\b[^,.!?;]*/i],
    ['duration',/\b(?:for\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|half an?|quarter an?)\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?)\b/i],
    ['frequency',/\b(?:every\s+(?:day|morning|night|time|week)|always|often|sometimes|repeatedly|constantly|twice|three times|all the time)\b/i],
    ['quantity',/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|a few|several|many|much|half|double|twice)\b/i],
    ['intensity',/\b(?:very|extremely|barely|quietly|loudly|gently|furiously|carefully|slowly|quickly)\b/i],
  ];
  for(const [category,rx] of patterns){const m=text.match(rx);if(m&&!out.some(x=>x.phrase.toLowerCase()===m[0].toLowerCase()))out.push({phrase:m[0],category,source:'literal_surface'});}
  return out;
}

function sourceEventStructure(parsed,text){
  const source=normalized(text);const events=(parsed.events||[]).filter(e=>e.sourceForm&&e.clauseSpan&&source.includes(normalized(e.clauseSpan))).map(e=>({predicateSurface:e.predicate,directObjectSurface:e.directObject||null,clauseSpan:e.clauseSpan,execution:e.execution||null,negation:Boolean(e.negation)}));
  const relations=(parsed.relations||[]).filter(r=>r.type!=='embedded').map(r=>({type:r.type,marker:r.marker,description:r.description}));
  const ctx=parsed.context||{};
  return {events,relations,sourceRelations:(ctx.relations||[]).map(r=>({relation:r.relation,marker:r.marker})),sourceGoals:(ctx.goals||[]).filter(g=>g.evidence==='omission_predicate'||g.evidence==='refusal_predicate').map(g=>({execution:g.execution,text:g.text})),sourceStates:(ctx.states||[]).filter(s=>s.evidence==='source').map(s=>({kind:s.kind,text:s.text})),associations:(ctx.associations||[]).map(a=>({mention:a.mention,relation:a.relation,concept:a.concept,evidence:a.evidence}))};
}

function semanticEvidence(text,bound,parsed){
  const actorless=cleanSourcePhrase(text);
  const surfaceTerms=sourceTermMatches(text,bound);
  const modifiers=sourceModifiers(text,bound);
  const structure=sourceEventStructure(parsed,text);
  const relationMarkers=structure.relations.map(x=>x.marker).filter(Boolean);
  const explicitPolarity=bound.actionPolarity&&bound.actionPolarity!=='active'?bound.actionPolarity:null;
  const lexicalNegation=/\b(?:not|never|no|without|hardly)\b/i.test(text);
  const explicitContrast=relationMarkers.some(x=>/^(?:but|while|before|after|then|because|so|yet|and|until|as if|unless)$/i.test(x))||structure.sourceRelations.length>0||sourceSegments(text).length>1;
  const actorBound=bound.actor&&bound.actor!=='unknown';
  const ambiguity=(bound.allConcepts||[]).filter(c=>c.confidence<0.8||c.evidenceSource!=='explicit_lexical').map(c=>({surface:c.surfaceText,canonical:c.canonicalName,confidence:c.confidence,evidenceSource:c.evidenceSource}));
  const knowledgeAssociations=structure.associations.filter(a=>RELATED_RELATIONS.has(a.relation));
  return {
    originalPhrase:actorless,
    recognizedConceptSurfaces:surfaceTerms,
    actionRole:bound.boundRoles?.action?{surface:bound.boundRoles.action.surfaceText,confidence:bound.boundRoles.action.confidence}:null,
    primaryPredicateSurface:parsed.groundedEvent?.predicate||parsed.events?.[0]?.predicate||null,
    objectRoles:Object.fromEntries(Object.entries(bound.boundRoles||{}).filter(([role])=>['target','activity','beverage','ingredient','location','instrument'].includes(role)).map(([role,c])=>[role,{surface:c.surfaceText,confidence:c.confidence}])),
    behavior:{polarity:explicitPolarity||'active',negationPresent:lexicalNegation,frequency:bound.frequency||null,duration:bound.duration||null,quantity:bound.quantity||null,intensity:bound.intensity||null,observedState:bound.observedState||null,expectedState:bound.expectedState||null,sourceModifiers:modifiers,explicitContrast,relationMarkers},
    eventStructure:structure,
    frameHint:{id:bound.frameId,name:bound.frameName,confidence:bound.arbitration?.confidence??null,usedAsQueryText:false},
    ambiguity,
    knowledgeAssociations,
    actorBound,
    safety:{sensitivity:bound.sensitivity,outcomeType:bound.outcomeType},
  };
}

function makeSourcePhrases(text,parsed){
  const segs=sourceSegments(text);
  const candidates=[];
  for(const s of segs)if(s.phrase)candidates.push({phrase:s.phrase,sourceSegments:[s.source],connector:s.connector||null,form:'single_clause'});
  for(let i=1;i<segs.length;i++){
    const left=segs[i-1],right=segs[i];
    const connective=right.connector||'and';
    const phrase=cleanSourcePhrase(`${left.phrase} ${connective} ${right.phrase}`);
    candidates.push({phrase,sourceSegments:[left.source,right.source],connector:connective,form:'paired_clauses'});
  }
  const whole=cleanSourcePhrase(text);
  if(whole)candidates.push({phrase:whole,sourceSegments:[text],connector:null,form:'whole_expression'});
  for(const event of parsed.events||[]){
    if(event.sourceForm&&event.clauseSpan){const p=cleanSourcePhrase(event.clauseSpan);if(p)candidates.push({phrase:p,sourceSegments:[event.clauseSpan],connector:null,form:'canonical_source_event_span'});}
  }
  const seen=new Set();
  return candidates.filter(c=>{const key=normalized(c.phrase);if(!key||seen.has(key))return false;seen.add(key);return tokens(c.phrase).length<=MAX_QUERY_WORDS;});
}

function scorePhrase(candidate,evidence){
  const phrase=normalized(candidate.phrase);let score=0;
  for(const t of evidence.recognizedConceptSurfaces){const s=normalized(t.surface);if(s&&phrase.includes(s))score+=t.role==='action'?4:t.role==='behavior'?3:2;}
  if(evidence.actionRole?.surface&&phrase.includes(normalized(evidence.actionRole.surface)))score+=4;
  if(evidence.primaryPredicateSurface&&phrase.includes(normalized(evidence.primaryPredicateSurface)))score+=6;
  const targetSurfaces=Object.values(evidence.objectRoles||{}).map(x=>normalized(x.surface)).filter(Boolean);
  const hasTarget=targetSurfaces.some(x=>phrase.includes(x));
  if(hasTarget)score+=3;
  if(/\b(?:it|one|they|them|its|their)\b/.test(phrase)&&!hasTarget)score-=4;
  for(const m of evidence.behavior.sourceModifiers)if(phrase.includes(normalized(m.phrase)))score+=3;
  if(evidence.behavior.explicitContrast&&candidate.form==='paired_clauses')score+=4;
  if(candidate.connector)score+=1;
  if(candidate.form==='whole_expression')score-=1;
  const n=tokens(candidate.phrase).length;
  score+=Math.max(0,2-Math.abs(7-n)*0.25);
  return Number(score.toFixed(2));
}

function choosePhrase(candidates,evidence,{pairedOnly=false,singleOnly=false,requireModifier=false}={}){
  let xs=candidates.filter(c=>!pairedOnly||c.form==='paired_clauses');
  if(singleOnly)xs=xs.filter(c=>c.form==='single_clause'||c.form==='canonical_source_event_span');
  if(requireModifier){const signal=evidence.behavior.sourceModifiers.map(m=>normalized(m.phrase));xs=xs.filter(c=>signal.some(s=>s&&normalized(c.phrase).includes(s)));}
  if(!xs.length)return null;
  return xs.map(c=>({...c,score:scorePhrase(c,evidence)})).sort((a,b)=>b.score-a.score||tokens(a.phrase).length-tokens(b.phrase).length||a.phrase.localeCompare(b.phrase))[0];
}

function associationCandidates(text,bound,evidence,direct){
  const accepted=[];const raw=normalized(text);
  for(const association of evidence.knowledgeAssociations){
    const mention=normalized(association.mention),target=String(association.concept||'');
    const source=bound.allConcepts.find(c=>normalized(c.surfaceText)===mention&&c.confidence>=0.85&&c.evidenceSource==='explicit_lexical');
    if(!source||!raw.includes(mention)||!target||raw.includes(normalized(target)))continue;
    const graph=knowledgeGraphService.getOutgoing(Number((/^cidx_(\d+)$/.exec(source.conceptId)||[])[1]));
    const corroborated=graph.some(e=>e.rel===association.relation&&normalized(e.targetName)===normalized(target));
    if(!corroborated)continue;
    // Keep associations diagnostic unless the exact neighbor also shares a grounded source phrase.
    const related=sourceTermMatches(text,bound).some(t=>normalized(t.surface)===mention);
    if(!related)continue;
    accepted.push({mention,relation:association.relation,target,query:direct?`${direct.phrase} ${target}`.trim():`${mention} ${target}`.trim(),evidence:'exact lexical source + indexed relationship + direct source phrase'});
  }
  return accepted.filter(x=>tokens(x.query).length<=MAX_QUERY_WORDS);
}

function dedupe(suggestions){const seen=new Set();return suggestions.filter(s=>{const k=normalized(s.query);if(!k||seen.has(k))return false;seen.add(k);return true;});}

export function planGifSearch(text){
  if(typeof text!=='string'||!text.trim()||text.length>500)throw new Error('Enter an expression up to 500 characters.');
  const started=performance.now();
  const bound=bindSituation(text.trim());
  if(PROTECTED_SENSITIVITY.has(bound.sensitivity)||bound.outcomeType==='respectful_reflection')return {protected:true,suggestions:[],latencyMs:Number((performance.now()-started).toFixed(3)),evidence:{sensitivity:bound.sensitivity,outcomeType:bound.outcomeType}};
  const parsed=parseToCanonicalSemantics(text.trim(),new Set(),bound);
  const evidence=semanticEvidence(text,bound,parsed);
  const phrases=makeSourcePhrases(text,parsed);
  const direct=choosePhrase(phrases,evidence,{singleOnly:true})||choosePhrase(phrases,evidence);
  const behavior=choosePhrase(phrases,evidence,{pairedOnly:evidence.behavior.explicitContrast||evidence.behavior.sourceModifiers.length>0,requireModifier:evidence.behavior.sourceModifiers.length>0});
  const suggestions=[];
  if(direct){suggestions.push({kind:'direct',query:direct.phrase,ranking:1,selectionBasis:'highest-scoring concise source phrase containing recognized activity/evidence',evidence:{matchedSurfaceTerms:evidence.recognizedConceptSurfaces.filter(t=>normalized(direct.phrase).includes(normalized(t.surface))).map(t=>t.surface),sourceSegments:direct.sourceSegments,form:direct.form}});}
  if(behavior&&(!direct||normalized(behavior.phrase)!==normalized(direct.phrase))&&((evidence.behavior.sourceModifiers.length>0&&evidence.behavior.sourceModifiers.some(m=>normalized(behavior.phrase).includes(normalized(m.phrase))))||(evidence.behavior.explicitContrast&&behavior.form==='paired_clauses'))){
    suggestions.push({kind:'behavioral',query:behavior.phrase,ranking:2,selectionBasis:'source phrase preserves explicit modifier or event relation',evidence:{sourceModifiers:evidence.behavior.sourceModifiers.filter(m=>normalized(behavior.phrase).includes(normalized(m.phrase))),sourceSegments:behavior.sourceSegments,connector:behavior.connector,form:behavior.form}});
  }
  const related=associationCandidates(text,bound,evidence,direct);
  for(const item of related.slice(0,1))if(!suggestions.some(s=>normalized(s.query)===normalized(item.query)))suggestions.push({kind:'related',query:item.query,ranking:3,selectionBasis:'retrieved relationship has exact source and indexed corroboration',evidence:item});
  const unique=dedupe(suggestions).slice(0,3).map((s,i)=>({...s,ranking:i+1}));
  return {protected:false,originalExpression:text.trim(),suggestions:unique,selectedSuggestion:unique[0]||null,evidence,latencyMs:Number((performance.now()-started).toFixed(3))};
}
