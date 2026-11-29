// Symbolic clause projection over the existing canonical vocabulary.
// Proposals here are evidence-bound, and intentionally leave unknown roles empty.
const {getIndexedPredicateCandidates,isCanonicalActionWord}=await import("../../../../../src/lib/semantic-parser.ts");
const word=/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;
const lower=(s)=>s?.toLowerCase() ?? "";
const pronoun=/^(?:he|she|they|we|i|you|my partner|nobody)$/i;
const determiner=/^(?:the|a|an|his|her|their|my|our|this|that|these|those|both|\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i;
const auxiliary=/^(?:am|is|are|was|were|be|been|being|have|has|had|do|does|did|can|could|may|might|would|should|will|must)$/i;
const modal=/^(?:can|could|may|might|would|should|will|must)$/i;
const closedAdverb=/^(?:still|already|just|only|never|not|also|even|yet|no longer)$/i;
const loc=/^(?:in|on|at|beside|near|by|under|behind|inside|across|along|into|onto|to|from|around|through)$/i;
const particle=/^(?:up|off|out|back|away|down|over)$/i;
const observedState=/^(?:open|ajar|closed|shut|off|on|empty|full|wet|dry|damp|dirty|clean|greasy|sticky|upset|asleep|awake|ready|visible|bare|loose|quiet|silent|missing)$/i;
const reporting=/^(?:say|claim|insist|report|think|believe|assume|hear|notice|see|realize)$/i;
const grammaticalHeads=new Set(["put","lie","intend","try","forget","refuse","ask","plan","want","hope"]);
const lexicalIrregular=new Map(Object.entries({
  left:"leave", put:"put", took:"take", taken:"take", done:"do", did:"do", went:"go", gone:"go",
  came:"come", come:"come", got:"get", gotten:"get", laid:"lay", lay:"lie", lying:"lie",
  stood:"stand", sat:"sit", told:"tell", said:"say", thought:"think", found:"find",
  forgotten:"forget", forgot:"forget", shut:"shut", spread:"spread", kept:"keep",
  hung:"hang", bought:"buy", brought:"bring", heard:"hear", seen:"see", saw:"see",
  held:"hold", caught:"catch", ate:"eat", eaten:"eat", fed:"feed", set:"set", read:"read",
}));
const measures=/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|an?) (?:seconds?|minutes?|hours?|days?|weeks?)\b/i;
const weekday=/^(?:on )?(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|yesterday|today|tonight|this morning|last night)\b/i;
const splitReasons=/\b(?:who|whom|whose|which|that|because|although|while|before|after|if|when|unless)\b/i;

function tokens(text) {
  return [...text.matchAll(word)].map(match=>({s:match[0],i:match.index,end:match.index+match[0].length}));
}
function indexed(surface) {
  const key=lower(surface);
  const irregular=lexicalIrregular.get(key);
  if (irregular && (getIndexedPredicateCandidates(irregular).length || isCanonicalActionWord(irregular) || grammaticalHeads.has(irregular))) return irregular;
  const evidence=getIndexedPredicateCandidates(key);
  const bases=[key,key.replace(/(?:ies|ied)$/,"y"),key.replace(/(?:ing|ed|es|s)$/,"")];
  if (/(?:ing|ed)$/i.test(key)) {
    const stem=key.replace(/(?:ing|ed)$/,"");
    bases.push(stem+"e",stem.replace(/(.)\1$/,"$1"));
  }
  return evidence.find(x=>bases.includes(x.lemma))?.lemma ??
    bases.find(base=>base && (grammaticalHeads.has(base) || isCanonicalActionWord(base) ||
      getIndexedPredicateCandidates(base).some(x=>x.lemma===base)));
}
const identity=(surface)=>/^i$/i.test(surface)?"self":/^we$/i.test(surface)?"both":
  /^(?:he|she|they|my partner)$/i.test(surface)?"partner":"unknown";
const exact=(text,part)=>lower(text).includes(lower(part));
const event=(id,clauseSpan,fields)=>({
  id,clauseSpan,type:"action",actor:"unknown",execution:"asserted",negation:false,polarity:"active",...fields,
});
const relation=(a,b,type,marker)=>({sourceEventId:a.id,targetEventId:b.id,type,marker});
function classify(marker) {
  if (/^(?:after|before|then|until|by the time|once)$/i.test(marker)) return "temporal_sequence";
  if (/^(?:although|even though|but|yet)$/i.test(marker)) return "contrast";
  if (/^(?:while|as|when)$/i.test(marker)) return "temporal_simultaneous";
  if (/^(?:if|unless)$/i.test(marker)) return "condition";
  return "coordination";
}
function temporalPrefix(text) {
  const matched=text.match(/^(During [^,]+|At (?:breakfast|lunch|dinner|bedtime|noon)|By (?:breakfast|lunch|dinner|bedtime|noon)),\s*(.+)$/i);
  if (matched) return {time:matched[1],body:matched[2]};
  const bare=text.match(/^(Yesterday|Today|Tonight|This morning|Last night|During (?:breakfast|lunch|dinner)),?\s+(.+)$/i);
  return bare ? {time:bare[1],body:bare[2]} : {body:text};
}
function headOf(body,inherited) {
  const parts=tokens(body);
  if (parts.length<2) return;
  let pos=0, subject;
  const direct=body.match(/^(he|she|they|we|i|you|my partner|nobody)\b/i);
  if (direct) {
    subject=direct[0];
    pos=tokens(subject).length;
  } else if (determiner.test(parts[0].s)) {
    const index=parts.findIndex((part,i)=>i>0 && auxiliary.test(part.s));
    if (index<2) return;
    subject=body.slice(0,parts[index].i).trim();
    if (splitReasons.test(subject)) return;
    pos=index;
  } else if (!inherited || !/(?:ed|s)$/i.test(parts[0].s) && !lexicalIrregular.has(lower(parts[0].s))) return;
  else subject=inherited;
  let aux=[], flags=[];
  while (parts[pos] && (auxiliary.test(parts[pos].s) || closedAdverb.test(parts[pos].s))) {
    const value=parts[pos++].s;
    (auxiliary.test(value)?aux:flags).push(value);
  }
  if (!parts[pos]) {
    // Copula with an explicit short state such as "was still on".
    const last=flags.at(-1);
    if (last && observedState.test(last) && aux.length) pos=parts.length-1;
    else return;
  }
  return {parts,pos,subject,aux,flags};
}
function attach(text) {

  let object=text, prepPhrase, prepRole, time, duration;
  const temporal=text.match(/\b((?:since|until) (?:breakfast|lunch|dinner|bedtime|noon|morning|yesterday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))$/i);
  if (temporal) {time=temporal[1]; object=text.slice(0,temporal.index).trim();}
  const dur=object.match(/\bfor (.+)$/i);
  if (dur && measures.test(dur[1]) && dur[1].match(measures)?.[0]===dur[1]) {
    duration=dur[1];object=object.slice(0,dur.index).trim();
  }
  const p=tokens(object);
  const boundary=p.findIndex((token,i)=>(loc.test(token.s)||/^with$/i.test(token.s)) && p[i+1] && determiner.test(p[i+1].s));
  if (boundary>=0) {
    const pp=p[boundary];
    const span=object.slice(pp.end).trim();
    if (span && !splitReasons.test(span) && !/\b(?:and|or)\b/i.test(span)) {
      prepPhrase={prep:pp.s,object:span};
      prepRole=/^(?:to|into|onto)$/i.test(pp.s)?"destination":loc.test(pp.s)?"location":"complement";
      object=object.slice(0,pp.i).trim();
    }
  }
  const directional=object.match(/^(.*?)\s*\b(upstairs|downstairs|outside|inside|away)$/i);
  if (!prepPhrase && directional) {
    object=directional[1].trim();
    prepPhrase={prep:"",object:directional[2]};
    prepRole="destination";
  }
  return {directObject:object||undefined,prepPhrase,prepRole,time,duration};
}
function separateParticle(verb,tail,lemma=verb.toLowerCase()) {
  const parts=tokens(tail);
  let index=-1;
  if (particle.test(parts[0]?.s)) index=0;
  else if (parts.length>1) {
    index=parts.findIndex((part,i)=>i>0&&particle.test(part.s)&&
      parts.slice(i+1).some(next=>loc.test(next.s)||/^with$/i.test(next.s)));
    if (index<0&&particle.test(parts.at(-1)?.s)) index=parts.length-1;
  }
  if (index<0) return {predicate:verb,predicateLemma:lemma,tail};
  const part=parts[index];
  return {predicate:verb+" "+part.s,predicateLemma:lemma+" "+lower(part.s),tail:(tail.slice(0,part.i)+" "+tail.slice(part.end)).trim()};
}
function parseOne(text,id,inherited) {
  const {body,time}=temporalPrefix(text);
  const head=headOf(body,inherited);
  if (!head) return;
  const {parts,pos,subject,aux,flags}=head;
  const token=parts[pos];
  const spanAfter=body.slice(token.end).trim();
  const a=aux.map(lower);
  const f=flags.map(lower);
  const isNegated=f.includes("not")||f.includes("never")||/^nobody$/i.test(subject);
  const mode=a.find(s=>modal.test(s));
  const exec=isNegated?"negated":mode?"modal":"asserted";
  const subjectCount=subject?.match(/^(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i)?.[1];
  const common={actor:identity(subject),actorSurface:subject,execution:exec,negation:isNegated,polarity:isNegated?"negated":"active",
    auxiliaries:aux,modality:mode,time,subjectQuantity:subjectCount?{value:subjectCount}:undefined};
  const actualBe=a.some(x=>/^(?:am|is|are|was|were|be|been|being)$/.test(x));
  if (actualBe && (observedState.test(token.s)&&!spanAfter || loc.test(token.s))) {
    const scoped=loc.test(token.s)?attach(token.s+" "+spanAfter):undefined;
    const fields=scoped?.prepPhrase ? {prepPhrase:scoped.prepPhrase,prepRole:"location",time:scoped.time??time} :
      loc.test(token.s) ? {prepPhrase:{prep:token.s,object:spanAfter},prepRole:"location"} : {physicalState:token.s};
    if (loc.test(token.s) && (!spanAfter || splitReasons.test(spanAfter))) return;
    return {entry:event(id,text,{...common,type:"state",predicate:aux.at(-1),predicateLemma:"be",...fields,stateModifier:flags.join(" ")})};
  }
  const lemma=indexed(token.s) ??
    (actualBe && /^[a-z]+ing$/i.test(token.s) && /[aeiouy]/i.test(token.s.slice(0,-3)) &&
       !/^(?:(?:some|no|every|any)thing|interesting|outstanding|boring)$/i.test(token.s) ?
      lower(token.s).slice(0,-3) : undefined);
  if (!lemma) return;
  const passive=actualBe && /(?:ed|en)$/i.test(token.s) && !/ing$/i.test(token.s) ||
    actualBe && lexicalIrregular.has(lower(token.s)) && !/ing$/i.test(token.s);
  if (passive) {
    // Bound by-phrases supply a real agent only when the source has a pronoun.
    // Instrumental and locative 'by' are otherwise left as modifiers.
    const agent=spanAfter.match(/^(.*?)\s*\bby (him|her|them|me|us)$/i);
    const payload=(agent?.[1]??spanAfter).trim();
    const place=payload.match(/^(in|on|inside|under|beside|behind|near|at|by|into|along|across) (.+)$/i) ??
      (/^(?:outside|inside|upstairs|downstairs)$/i.test(payload) ? [payload,"",payload] : null);
    if (payload && (!place || splitReasons.test(place[2]))) return;
    const by=agent ? ({him:"he",her:"she",them:"they",me:"I",us:"we"})[lower(agent[2])] : undefined;
    return {entry:event(id,text,{...common,predicate:token.s,predicateLemma:lemma,voice:"passive",patient:subject,directObject:subject,
      actor:by?identity(by):"unknown",actorSurface:by,prepPhrase:place?{prep:place[1],object:place[2]}:undefined,
      prepRole:place?"location":undefined})};
  }
  // A particle after an infinitival marker belongs to that embedded verb,
  // not the matrix predicate ("went to cool down").
  const inf=spanAfter.match(/\bto\s+([a-z]+)\b/i);
  const infStart=inf&&indexed(inf[1])?inf.index:-1;
  const matrixTail=infStart>=0?spanAfter.slice(0,infStart).trim():spanAfter;
  const separated=separateParticle(token.s,matrixTail,lemma);
  let tail=infStart>=0?[separated.tail,spanAfter.slice(infStart)].filter(Boolean).join(" "):separated.tail;
  let action=separated.predicate;
  if (reporting.test(lemma) && tail && (/^that\b/i.test(tail) || /^(?:he|she|they|we|i|it)\b/i.test(tail) ||
      headOf(tail)?.aux.length)) {
    return {entry:event(id,text,{...common,predicate:action,predicateLemma:lemma,type:"speech",reportedClaim:tail.replace(/^that\s+/i,"")})};
  }
  const complement=tail.match(/^(?:(.*? )?((?:just |only |in order )?to))\s+(.+)$/i);
  const wants=/^(?:intend|plan|want|try|forget|refuse|ask|hope)$/i.test(lemma);
  if (complement && (wants || /^(?:pick|take|put|set|use|go|come|bring|carry|open|get|stop)$/i.test(lemma))) {
    const [,matrixTail,marker,childSpan]=complement;
    const childVerb=childSpan.match(/^[a-z]+\b/i)?.[0];
    const childLemma=childVerb&&indexed(childVerb);
    if (childLemma && !splitReasons.test(childSpan)) {
      const separatedChild=separateParticle(childVerb,childSpan.slice(childVerb.length).trim(),childLemma);
      const childPredicate=separatedChild.predicate;
      const fields=attach(separatedChild.tail);
      const matrix=attach((matrixTail??"").trim());
      const status=exec!=="asserted"?"unconfirmed":({intend:"intended",plan:"intended",want:"intended",try:"attempted",forget:"omitted",refuse:"refused",ask:"requested",hope:"intended"})[lemma]??"unconfirmed";
      if (/^it$/i.test(fields.directObject) && matrix.directObject && !/\b(?:and|or)\b/i.test(matrix.directObject)) {
        fields.referent=fields.directObject;
        fields.directObject=matrix.directObject;
      }
      const primary=event(id,text,{...common,predicate:action,predicateLemma:lemma,...matrix,time:matrix.time??time,
        purposeClause:!wants?childSpan:undefined,embeddedActivity:{predicate:childPredicate,directObject:fields.directObject,carrier:lemma}});
      const requestedActor=lemma==="ask" ? ({him:"he",her:"she",them:"they",me:"I",us:"we"})[lower(matrix.directObject)] : subject;
      if (!requestedActor) return {entry:primary};
      const child=event(id+"-inf",childSpan,{actor:identity(requestedActor),actorSurface:requestedActor,...fields,predicate:childPredicate,predicateLemma:separatedChild.predicateLemma,execution:status});
      return {entry:primary,child,childLink:relation(primary,child,wants?"embedded":"purpose",marker)};
    }
  }
  if (splitReasons.test(tail)) return;
  const fields=attach(tail);
  if (!fields.prepPhrase && /^upstairs|downstairs|outside|inside|away$/i.test(fields.directObject??"")) {
    fields.prepPhrase={prep:"",object:fields.directObject};fields.prepRole="destination";fields.directObject=undefined;
  }
  const count=fields.directObject?.match(/^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i)?.[1];
  return {entry:event(id,text,{...common,predicate:action,predicateLemma:separated.predicateLemma,...fields,time:fields.time??time,
    quantity:count?{value:count}:subjectCount?{value:subjectCount}:undefined})};
}
function proposition(raw) {
  const text=raw.trim().replace(/[.!?]+$/,"");
  if (!text || /[“”"]/.test(text)) return;
  // Do not split a string with more than two finite matrix segments or
  // turn an unverified adjective/nominal coordination into another event.
  let l,r,marker,fronted=false,prerequisite=false;
  const front=text.match(/^(After|Before|While|When|Although|Even though|If|Unless|By the time|Once) (.+?),\s+(.+)$/i);
  const dots=text.match(/^([^.!?]+)[.]\s+([^.!?]+)$/);
  if (front) {
    marker=front[1]; l=parseOne(front[3],"clause-main");r=parseOne(front[2],"clause-dependent");
    fronted=true; prerequisite=/^(?:if|unless)$/i.test(marker);
    if (!l||!r) return;
    l.entry.frontedRelation=true;
  } else if (dots) {
    marker=".";
    l=parseOne(dots[1],"clause-main");r=parseOne(dots[2],"clause-dependent");
    if (!l||!r) return;
  } else {
    const connectors=[...text.matchAll(/,?\s+(and then|even though|by the time|although|but|yet|while|before|after|until|then|and)\s+/gi)];
    for (const connector of connectors) {
      const left=text.slice(0,connector.index).trim();
      const right=text.slice(connector.index+connector[0].length).trim();
      const x=parseOne(left,"clause-main");
      const y=x&&parseOne(right,"clause-dependent",x.entry.actorSurface);
      if (!x||!y) continue;
      if (x.entry.type==="speech" && !/[,]/.test(connector[0])) continue;
      if (x.entry.type==="speech" && !/^(?:but|yet|although|even though|then|and then)$/i.test(connector[1])) continue;
      if (/^it$/i.test(y.entry.directObject) && x.entry.actorSurface &&
          lower(x.entry.actorSurface)===lower(y.entry.actorSurface) && x.entry.directObject &&
          !/\b(?:and|or)\b/i.test(x.entry.directObject)) {
        y.entry.referent=y.entry.directObject;
        y.entry.directObject=x.entry.directObject;
      }
      // A dropped subject in coordination is supported; a different tense
      // marker alone cannot license an implicit actor in a subordinate.
      if (/^(?:before|after|while)$/i.test(connector[1]) && !/^(?:he|she|they|we|I|you|the|a|an|his|her|my|their|our)\b/i.test(right)) continue;
      l=x;r=y;marker=connector[1];break;
    }
    if (!l) l=parseOne(text,"clause-main");
    if (!l) return;
  }
  if (prerequisite) {
    r.entry.execution="unconfirmed";
    if(l.entry.execution==="asserted") l.entry.execution="unconfirmed";
    for(const node of [l.child,r.child]) if(node)node.execution="unconfirmed";
  }
  const events=[l.entry,...(r?[r.entry]:[]),...(l.child?[l.child]:[]),...(r?.child?[r.child]:[])];
  const relations=[
    ...(r && marker!=="."?[relation(l.entry,r.entry,classify(marker),marker)]:[]),
    ...[l.childLink,r?.childLink].filter(Boolean),
  ];
  return {raw:text,events,relations,grammarEvidence:{fronted,multiSentence:marker===".",hypothetical:prerequisite}};
}
// Equivalent clause spans can carry better evidence from the existing
// parser, especially intensity, lexical aspect, and situated states.
// Architecture overlays add new evidence; they do not displace a richer
// contract simply because the new scan also found a finite auxiliary.
function preservesExistingRoles(graph,previous) {
  if (!previous || graph.events.length!==previous.events.length ||
      graph.relations.length!==previous.relations.length) return false;
  const matches=graph.events.map((node,i)=> {
    const old=previous.events[i];
    return lower(node.clauseSpan)===lower(old.clauseSpan) &&
      lower(node.actorSurface)===lower(old.actorSurface) &&
      node.execution===old.execution && Boolean(node.negation)===Boolean(old.negation);
  });
  if (matches.some(ok=>!ok)) return false;
  if (!graph.relations.every((edge,i)=>lower(edge.marker)===lower(previous.relations[i].marker))) return false;
  const repairedParticle=graph.events.some((node,i)=>{
    const old=previous.events[i];
    const particle=node.predicate?.match(/\b(up|off|out|back|away|down|over)$/i)?.[1];
    return particle&&lower(node.clauseSpan)===lower(old.clauseSpan)&&old.directObject&&
      new RegExp(`\\b${particle}\\s*$`,`i`).test(old.directObject)&&
      lower(old.directObject.replace(new RegExp(`\\s+${particle}\\s*$`,`i`),""))===lower(node.directObject??"");
  });
  if (repairedParticle) return false;
  const added=graph.events.some((node,i)=>{
    const old=previous.events[i];
    return (node.voice&&!old.voice)||(node.patient&&!old.patient)||(node.referent&&!old.referent)||
      (node.reportedClaim&&!old.reportedClaim)||(node.physicalState&&!old.physicalState)||
      (node.time&&!old.time)||(node.duration&&!old.duration)||(node.quantity&&!old.quantity)||
      (node.prepPhrase&&!old.prepPhrase);
  });
  return !added;
}

export function recoverGrammar(text,previous) {
  const graph=proposition(text);
  if (!graph) return previous;
  const a=graph.events[0];
  const old=previous?.events[0];
  const falseCoordination=!graph.relations.length && previous?.relations.some(edge=>edge.marker.toLowerCase()==="and") &&
    /\b(?:and|or)\b/i.test(a.directObject??"") &&
    previous.events.slice(1).some(e=>/^(?:the|his|her|theirs|those|these)\b/i.test(e.clauseSpan));
  const conjugateRecovery=graph.events.length===2 && graph.events.some(e=>e.referent);
  const particleRepair=graph.events.some((e,i)=>{
    const oldEvent=previous?.events?.[i];
    const particle=e.predicate?.match(/\b(up|off|out|back|away|down|over)$/i)?.[1];
    return particle&&oldEvent?.directObject&&lower(e.clauseSpan)===lower(oldEvent.clauseSpan)&&
      new RegExp(`\\b${particle}\\s*$`,`i`).test(oldEvent.directObject)&&
      lower(oldEvent.directObject.replace(new RegExp(`\\s+${particle}\\s*$`,`i`),""))===lower(e.directObject??"");
  });
  const specialized=particleRepair || falseCoordination || conjugateRecovery || graph.grammarEvidence.fronted || graph.grammarEvidence.multiSentence ||
    graph.events.some(x=>x.voice==="passive") || graph.events.some(e=>e.auxiliaries?.length) ||
    graph.relations.some(x=>x.type==="purpose"||x.type==="embedded") || graph.events.some(x=>x.execution!=="asserted");
  if (!old) return graph;
  if (preservesExistingRoles(graph,previous)) return previous;
  // Do not subsume a previously grounded independent assertion into one
  // infinitive object. Independent clauses must remain explicit even if
  // their token spans are also present in the new, less scoped argument.
  if (previous.events.some(node => node.execution==="asserted" && !node.negation && node.actorSurface &&
    !/\b(?:in|on|at|beside|behind|by|with|near|under)\b/i.test(node.actorSurface) &&
    previous.relations.some(edge => edge.targetEventId===node.id && edge.type==="coordination") &&
    !graph.events.some(candidate => candidate.execution==="asserted" && !candidate.negation &&
      lower(candidate.clauseSpan)===lower(node.clauseSpan)))) return previous;

  if (!specialized && (a.type!=="state" || old.physicalState || old.prepPhrase)) return previous;
  if (old.execution==="modal" || old.execution==="negated") {
    if (a.execution==="asserted") return previous;
  }
  // Favor genuine recovered roles over changes to an already grounded
  // lexical frame, preserving earlier quantified and semantic details.
  if (!specialized && old.actorSurface && old.directObject) return previous;
  if (!exact(graph.raw,a.clauseSpan)) return previous;
  return graph;
}

export const inspectGrammar=proposition;
