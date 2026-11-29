// Narrow source-span recovery for roles the existing canonical parser leaves
// underdetermined. 'Unknown' is an explicit participant value, not a pronoun.
const {getIndexedPredicateCandidates,parseToCanonicalSemantics}=await import("../../../../../src/lib/semantic-parser.ts");
const plain=(text)=>text?.toLowerCase().trim() ?? "";
const actual=(e)=>e?.execution==="asserted" && !e.negation;
const uncertain=/\b(?:might|could|would|if|imagines?|pretends?|wants? to|plans? to|supposed to)\b/i;
const negated=/\b(?:not|never|didn['’]t|doesn['’]t|hasn['’]t)\b/i;
const namedActor=/^(he|she|they|we|I|my partner)\s+/i;
const normalize=(s)=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? "";
const id=(name)=>"scope-"+name;
const event=(span,fields)=>({actor:"unknown",type:"action",execution:"asserted",negation:false,clauseSpan:span,...fields,id:id(fields.id??"event")});
const link=(a,b,type,marker)=>({sourceEventId:a.id,targetEventId:b.id,type,marker});
const withLink=(graph,a,b,type,marker)=>({...graph,events:[a,b],relations:[link(a,b,type,marker)]});
const count=String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)`;
const duration=String.raw`(?:${count}|an?|half an?) (?:minutes?|hours?|seconds?)`;
const place=String.raw`(?:in|on|under|by|beside|behind|at|along|inside|across)`;
const stateEnd=/^(.+?) (wide open|partly open|open|off|on|ajar|playing|beeping|glowing(?: like .+)?|lit|switched on|rattling|rolled into .+|bunched into .+|pulled open(?: like .+)?)$/i;

function parsed(span,bound) {
  const found=parseToCanonicalSemantics(span,new Set(),bound).groundedEvent;
  return found && actual(found) ? found : undefined;
}
function direct(span,verb,bound,fields) {
  const found=parsed(span,bound);
  if (found) return {...found,...fields};
  const evidence=getIndexedPredicateCandidates(verb.toLowerCase()==="came"?"come":verb);
  if (!evidence.length) return;
  return event(span,{...fields,predicate:verb,predicateLemma:evidence[0].lemma});
}
function leaveState(a) {
  if (!actual(a) || !/^(?:leave|left)$/i.test(a.predicateLemma)) return a;
  const parsed=a.directObject?.match(stateEnd);
  if (!parsed || /\b(?:who|that|and|while|instead)\b/i.test(parsed[1])) return a;
  return {...a,directObject:parsed[1],physicalState:parsed[2]};
}

function recoverUnlinked(raw,bound) {
  // Existential locatives assert a state, not an action by a partner.
  const stacked=raw.match(new RegExp(`^(?:(Every \\w+(?: \\w+)?),? )?there (?:are|were) (${count}) (.+?) (stacked|lined up|piled) (?:right )?(${place}) ((?:the|a|an|our|my|their|his|her) .+)$`,"i"));
  if (stacked && !uncertain.test(raw) && !negated.test(raw)) {
    const [,frequency,value,object,physicalState,prep,location]=stacked;
    if (/\b(?:and|or|because|if|while)\b/i.test(object+" "+location)) return;
    const state=event(raw,{id:"existential",actor:"unknown",predicate:physicalState,predicateLemma:physicalState,
      type:"state",directObject:object,physicalState,quantity:{value},frequency,
      prepPhrase:{prep,object:location},prepRole:"location"});
    return {raw,events:[state],relations:[]};
  }
  const detour=raw.match(/^(.*?\b(?:walking|walks?|wandering|wander\w*|browsing|browse\w*)\b .+?) (when|although|even though) ((?:we|I|he|she|they) (?:had )?only (?:came|went) in to (?:buy|get|pick up) .+)$/i);
  if (detour && !uncertain.test(raw) && !negated.test(raw)) {
    const [,a,marker,b]=detour;
    const verb=a.match(/\b(?:walk\w*|wander\w*|brows\w*)\b/i)?.[0];
    const source=direct(a,verb,bound,{id:id("browsing")});
    const target=direct(b,b.match(/\b(came|went)\b/i)[0],bound,{id:id("errand"),actorSurface:b.match(namedActor)?.[1],
      purposeClause:b.match(/\bto (.+)$/i)?.[1]});
    if (source && target) return withLink({raw},source,target,"contrast",marker);
  }
}
export function recoverScopes(graph,text,bound) {
  const raw=text.trim().replace(/[.!?]+$/,"");
  let result=graph ?? recoverUnlinked(raw,bound);
  if (!result) return;
  let [a,b]=result.events;
  if (!a) return;
  const [edge]=result.relations;
  if (!a.actorSurface && !namedActor.test(a.clauseSpan)) a={...a,actor:"unknown"};
  if (b && !b.actorSurface && !namedActor.test(b.clauseSpan)) b={...b,actor:"unknown"};
  if (actual(a) && b && /^(?:rather than|instead of)$/i.test(edge?.marker ?? "") &&
      /^(?:[\w'-]+ing)\b/i.test(b.clauseSpan) && !uncertain.test(b.clauseSpan)) {
    b={...b,execution:"omitted",polarity:"omitted_forgotten"};
  }
  if (actual(a) && b?.execution==="omitted" && /^it$/i.test(b.directObject) &&
      a.directObject && !/\b(?:and|or)\b/i.test(a.directObject) &&
      /^(?:rather than|instead of)$/i.test(edge?.marker??"")) {
    b={...b,directObject:a.directObject};
  }
  if (actual(a) && b && edge?.marker==="hard enough to make" && !a.directObject) {
    const source=parsed(a.clauseSpan,bound);
    if (source?.directObject) a={...a,directObject:source.directObject};
  }
  const mannerPart=actual(a) && !a.prepPhrase && a.directObject?.match(/^(.+?) from (the middle|the end|the top|the bottom)$/i);
  if (mannerPart && /^(?:squeeze|roll|press|push)$/i.test(a.predicateLemma)) {
    a={...a,directObject:mannerPart[1],prepPhrase:{prep:"from",object:mannerPart[2]},prepRole:"complement"};
  }
  if (a.execution===undefined && b && edge?.type==="condition") {
    const observed=a.clauseSpan.match(/^(?:he|she|they|I|we|my partner) (?:is|are|am|was|were) (visibly .+)$/i);
    if (observed && !uncertain.test(a.clauseSpan) && !negated.test(a.clauseSpan)) {
      a={...a,type:"state",predicateLemma:"be",physicalState:observed[1],execution:"asserted"};
    }
  }
  // An optional explicit contrast word belongs to the condition marker,
  // not the object of the embedded activity.
  if (actual(a) && b && edge?.marker==="when" && a.duration && /\beven$/i.test(a.clauseSpan) &&
      /^even$/i.test(a.directObject ?? "")) {
    a={...a,directObject:undefined,clauseSpan:a.clauseSpan.replace(/ even$/i,"")};
    result={...result,relations:[{...edge,marker:"even when"},...result.relations.slice(1)]};
  }
  a=leaveState(a);
  if (b) b=leaveState(b);
  result={...result,events:[a,...(b?[b]:[]),...result.events.slice(2)]};
  if (uncertain.test(raw) || negated.test(raw)) return result;

  // Recover a placement in a small complement, including the negative
  // alternative, without treating hanging as an executed action.
  if (!b && actual(a) && /^(?:drape|drop|place|leave|lay)$/i.test(a.predicateLemma)) {
    const substitute=raw.match(new RegExp(`^(.+? (${place}) .+?) (rather than|instead of) (hanging|storing|putting) (.+)$`,"i"));
    if (substitute) {
      const [,scene,,marker,verb,object]=substitute;
      let primary=parsed(scene,bound);
      const placed=primary?.directObject?.match(/^(.+?) (across|along|on|in|beside|by|under) ((?:the|a|an|my|his|her|their|our) .+)$/i);
      if (placed && !primary.prepPhrase) {
        primary={...primary,directObject:placed[1],prepPhrase:{prep:placed[2],object:placed[3]},prepRole:"location"};
      }
      if (primary?.directObject && primary.prepPhrase) {
        const omitted=event(`${verb} ${object}`,{id:"alternative",actor:a.actor,actorSurface:a.actorSurface,
          predicate:verb,predicateLemma:verb==="hanging"?"hang":verb==="storing"?"store":"put",
          directObject:/^it\b/i.test(object)?primary.directObject:object,execution:"omitted",polarity:"omitted_forgotten"});
        return withLink(result,primary,omitted,"contrast",marker);
      }
    }
  }

  // Resultative leaving is subordinate to departure; the affected noun
  // belongs to the leaving event, not the path or source of departure.
  if (!b && actual(a) && /^(?:leave|go out|walk out|get up|breeze|walk|exit|step)$/i.test(a.predicateLemma)) {
    const split=raw.match(/^(.+?),? (leaving) (.+)$/i);
    const departure=split && /\b(?:out of|from|away from|off|exit\w*|leav\w*)\b/i.test(split[1]);
    const state=departure && split[3].match(stateEnd);
    if (state && !/\b(?:who|that|while|because|instead|until)\b/i.test(state[1])) {
      const first=parsed(split[1],bound) ?? {...a,clauseSpan:split[1],directObject:undefined,prepPhrase:undefined};
      const remnant=event(`${split[2]} ${split[3]}`,{id:"persistence",actor:first.actor,actorSurface:first.actorSurface,
        predicate:split[2],predicateLemma:"leave",directObject:state[1],physicalState:state[2]});
      return withLink(result,{...first,actor:first.actorSurface?first.actor:"unknown"},remnant,"coordination","");
    }
  }


  // A compound predicate followed by a terminal time phrase is still
  // two events; a temporal noun is not a third finite predicate.
  if (actual(a) && edge?.marker==="until" && b &&
      /^(?:morning|evening|night|noon|breakfast|dinner|tomorrow)$/i.test(b.clauseSpan)) {
    const compound=raw.match(/^(.+?) and ((?:leaves?|left|keeps?|kept|holds?|held) .+?) until (.+)$/i);
    const left=compound && parsed(compound[1],bound);
    const right=compound && parsed(compound[2],bound);
    if (left && right?.directObject && right.prepPhrase) {
      result=withLink(result,{...left,id:id("prior")},{...right,id:id("retained"),actorSurface:left.actorSurface,actor:left.actor,
        time:"until "+compound[3],clauseSpan:compound[2]+" until "+compound[3]},"coordination","and");
      return result;
    }
  }
  // Preserve a completed second action and its prospective boundary.
  const cutoff=actual(a) && raw.match(/^(.+?) and ((?:falls? asleep|fell asleep|dozes? off|dozed off)) before (.+)$/i);
  if (cutoff && /^pick|choose|select/i.test(a.predicateLemma) && /(?:credits|first (?:scene|chapter|interview)|opening)/i.test(cutoff[3])) {
    const first={...a,clauseSpan:cutoff[1]};
    const sleep=event(cutoff[2]+" before "+cutoff[3],{id:"early-end",actor:a.actor,actorSurface:a.actorSurface,
      predicate:cutoff[2],predicateLemma:"fall asleep",time:"before "+cutoff[3]});
    return withLink(result,first,sleep,"coordination","and");
  }

  // Assert forgetting as the matrix event and keep its unexecuted action
  // separate. Do not turn an adjacent physical result into a causal claim.
  if (actual(a) && /^forget$/i.test(a.predicateLemma) && b) {
    const action=a.clauseSpan.match(/\b(?:forgets?|forgot) to ([a-z]+)(?: (.+))?$/i);
    if (action && getIndexedPredicateCandidates(action[1]).length) {
      const omitted=event([action[1],action[2]].filter(Boolean).join(" "),{id:"intended-step",actor:a.actor,actorSurface:a.actorSurface,
        predicate:action[1],predicateLemma:action[1],directObject:action[2],execution:"omitted",polarity:"omitted_forgotten"});
      return {...result,events:[a,b,omitted],relations:[...result.relations,link(a,omitted,"omitted_step","to")]};
    }
  }
  // Temporal adjuncts inside a counted object must not become nominal
  // arguments. Recognize spacing and optional schedule independently.
  if (actual(a) && /^set$/i.test(a.predicateLemma)) {
    const split=a.clauseSpan.match(new RegExp(`\\bsets? (${count}) (.+?) (${duration} apart)(?: (every .+))?$`,"i"));
    const window=a.clauseSpan.match(new RegExp(`\\bsets? (${count}) (.+?) (between [\\w:]+ and [\\w:]+)$`,"i"));
    if (split || window) {
      const [,value,object,time,frequency]=split??window;
      a={...a,directObject:object,quantity:{...a.quantity,value},time,frequency};
      result={...result,events:[a,...result.events.slice(1)]};
    }
  }

  if (actual(a) && a.prepPhrase?.object) {
    const dur=a.prepPhrase.object.match(/^(.+?) (for (?:the whole|the entire) .+)$/i);
    if (dur && !/\b(?:and|while|before|after)\b/i.test(dur[2])) {
      a={...a,prepPhrase:{...a.prepPhrase,object:dur[1]},duration:dur[2]};
      result={...result,events:[a,...result.events.slice(1)]};
    }
  }
  if (b && !b.execution && !b.negation) {
    const copula=b.clauseSpan.match(/^((?:the|a|an|my|his|her|their|our) [\w' -]+?) (?:is|are|was|were) ((?:already )?(?:overflowing|overfull|full to the brim|packed full|wide open|ajar))$/i);
    if (copula && /^(?:even though|although|while|when)$/i.test(edge?.marker ?? "")) {
      b={...b,actorSurface:copula[1],physicalState:copula[2],predicateLemma:"be",execution:"asserted",type:"state"};
      result={...result,events:[a,b,...result.events.slice(2)]};
    }
  }
  return result;
}

export function implicitActorAllowed(node) {
  return node.actor==="unknown" && Boolean(node.predicate && node.clauseSpan && normalize(node.clauseSpan)) &&
    (node.execution==="asserted" && !node.negation || node.voice==="passive" && Boolean(node.patient));
}
