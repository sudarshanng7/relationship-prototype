// Evidence adapters over the canonical parser, kept out of mobile imports.
const {getIndexedPredicateCandidates}=await import("../../../../../src/lib/semantic-parser.ts");
const amount=String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a(?: whole)?|an)`;
const interval=String.raw`${amount}(?: more)? (?:seconds?|minutes?|hours?|days?)`;
const countNames="one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
const tens={thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const count=(value)=>/^\d+$/.test(value) ? Number(value) : tens[value.toLowerCase()] ?? (countNames.indexOf(value.toLowerCase())+1 || undefined);
const norm=(s)=>s?.toLowerCase().trim() ?? "";
const exact=(raw,part)=>norm(raw).includes(norm(part));
const ok=(e)=>e?.execution==="asserted" && !e.negation;
const splitComplement=/^([\w'-]+(?: [\w'-]+)*?)\s+(?:right\s+)?(across|along|beside|through|under|behind|inside) ((?:the|a|an|his|her|their|our|my) .+)$/i;
const particle=/\b(?:kick(?:s|ed)?|turn(?:s|ed)?|put(?:s)?|pull(?:s|ed)?|take(?:s)?|took|push(?:es|ed)?)\b/i;
const owner={he:"his",she:"her",they:"their",i:"my",we:"our"};
export const fold=(s)=>s?.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? "";
export const has=(hay,needle)=>Boolean(fold(needle)) && (" "+fold(hay)+" ").includes(" "+fold(needle)+" ");

function particleAndLocation(event) {
  const found=event.clauseSpan.match(/^(he|she|they|i|we|my partner) (\w+) (.+?) (off|up|down|back|out)\b(?: (.+))?$/i);
  if (found && particle.test(found[2]) && !event.negation) {
    const [, ,head,object,part,tail]=found;
    const phrase=head+" "+part;
    const lemma=(getIndexedPredicateCandidates(phrase).find(item=>item.lemma.endsWith(" "+part))?.lemma ??
      getIndexedPredicateCandidates(head).find(item=>!item.lemma.includes(" "))?.lemma ?? event.predicateLemma);
    if (object && !/\b(?:and|or|because|while|without|if|to)\b/i.test(object) && lemma) {
      const location=tail?.match(/^(?:right )?(across|along|beside|in|on|into|under|behind|inside) (.+)$/i);
      const remnant=part==="back" && tail?.match(/^with (only (?:an? |one )?[\w'-]+ left)$/i);
      if (!tail || location || remnant) {
        return {...event,predicate:phrase,predicateLemma:lemma.endsWith(" "+part) ? lemma : lemma+" "+part,
          directObject:object,prepPhrase:location ? {prep:location[1],object:location[2]} : undefined,
          prepRole:location ? "location" : undefined,quantity:remnant ? {value:remnant[1]} : event.quantity};
      }
    }
  }
  const location=event.directObject?.match(splitComplement);
  if (location && !event.prepPhrase && ok(event) && !/\b(?:and|because|while|before|if)\b/i.test(location[3])) {
    return {...event,directObject:location[1],prepPhrase:{prep:location[2],object:location[3]},prepRole:"location"};
  }
  return event;
}
function measured(event) {
  if (!ok(event)) return event;
  const measured=event.clauseSpan.match(new RegExp(`^(?:he|she|they|i|we|my partner) (?:takes?|took|spends?|spent) (${interval}) (to )?(.+)$`,"i"));
  if (measured) {
    const [,duration,infinitive,body]=measured;
    const head=body.match(/^(settle on|decide on|choose|pick|explaining|describing|opening) (.+)$/i);
    if (head && !/\b(?:because|although|while|after|until|but|if)\b/i.test(head[2])) {
      const [,predicate,tail]=head;
      const purpose=tail.match(/^(.+?) (to (?:find|locate|retrieve|reach) .+)$/i);
      // Finite take-to-selection describes elapsed selection time. A to-phrase
      // after an activity object still describes a goal, not an achieved result.
      if (infinitive && !/settle on|decide on|choose|pick/i.test(predicate)) return event;
      return {...event,predicate,
        predicateLemma:({explaining:"explain",describing:"describe",opening:"open"})[norm(predicate)]??norm(predicate),
        directObject:purpose?.[1]??tail,duration,purposeClause:purpose?.[2],prepPhrase:undefined,prepRole:undefined};
    }
  }
  const dur=event.clauseSpan.match(new RegExp(`\\bfor (${interval})$`,"i"));
  const aspect=event.clauseSpan.match(/^(?:(?:he|she|they|i|we|my partner) )?(keeps? \w+ing)\b/i);
  if (dur && aspect && norm(event.predicate).startsWith("keep")) {
    return {...event,predicate:aspect[1],predicateLemma:norm(aspect[1]).replace(/^keeps /,"keep "),duration:dur[1],prepPhrase:undefined,prepRole:undefined};
  }
  return event;
}
function scopedSingle(event) {
  if (event.negation || !ok(event)) return event;
  event=particleAndLocation(measured(event));
  const claim=event.reportedClaim?.match(/^that (.+)$/i)?.[1];
  if (claim && /^(?:says?|said|insists?|claims?|reports?)$/i.test(event.predicate)) event={...event,reportedClaim:claim};
  // Determinative “a little” before a singular count noun is an attribute
  // of the noun phrase, rather than a measurement of event participation.
  if (norm(event.quantity?.value)==="a little" && event.directObject &&
      has(event.clauseSpan,"a little "+event.directObject) && /^do(?:es)?$/i.test(event.predicate)) {
    event={...event,directObject:"a little "+event.directObject,quantity:undefined};
  }
  return event;
}
function nominalCopula(event) {
  if (event.execution || event.negation) return event;
  const state=event.clauseSpan.match(/^(I|he|she|they|we|my partner) (am|is|are|was|were) (at|in|on|by|under|beside|behind) ((?:a|an|the|my|his|her|their|our) [\w'-]+(?: [\w'-]+)*)$/i);
  if (!state) return event;
  const [,actorSurface,predicate,prep,object]=state;
  return {...event,actorSurface,predicate,predicateLemma:"be",prepPhrase:{prep,object},prepRole:"location",execution:"asserted",type:"state"};
}
const connect=(a,b,type,marker)=>({events:[a,b],relations:[{sourceEventId:a.id,targetEventId:b.id,type,marker}]});
export function refineGraph(graph) {
  if (!graph?.events.length) return graph;
  let events=graph.events.map(e=>scopedSingle(nominalCopula(e)));
  let [a,b]=events;
  const [edge]=graph.relations;
  if (b) {
    // Rebind a conditional frequency to the true event head, retaining its
    // source time clause and keeping the condition distinct from causation.
    if (edge?.type==="condition" && norm(edge.marker)==="every time" && ok(a) &&
        norm(a.actorSurface)===norm(b.actorSurface) && has(graph.raw,a.clauseSpan+" "+edge.marker+" "+b.clauseSpan)) {
      a={...a,frequency:edge.marker+" "+b.clauseSpan};
      events[0]=a;
    }
    return {...graph,events};
  }
  const hearing=a.clauseSpan.match(/^(.+?) enough for (me|him|her|them|us) to hear (from|in|at) ((?:the|a|an|my|his|her|their|our) [\w'-]+(?: [\w'-]+)*)$/i);
  if (ok(a) && hearing && /\b(?:loudly|loud|quietly|softly)$/i.test(hearing[1])) {
    const [,action,listener,prep,place]=hearing;
    const ref={me:"I",him:"he",her:"she",them:"they",us:"we"}[norm(listener)];
    const effect={id:"audible-result",actorSurface:ref,predicate:"hear",predicateLemma:"hear",type:"action",execution:"asserted",
      prepPhrase:{prep,object:place},prepRole:"location",clauseSpan:`${listener} to hear ${prep} ${place}`};
    return {...graph,...connect({...a,clauseSpan:action,directObject:undefined,prepPhrase:undefined,intensity:action.match(/\w+$/)?.[0]},effect,"coordination","enough for")};
  }
  const part=a.clauseSpan.match(/^(.+? (?:hunt\w*|search\w*|look\w*) for ((?:his|her|their|my|our) ([a-z]+s))) while (one (?:is|was) (?:still |already )?in ((?:his|her|their|my|our) [\w'-]+))$/i);
  if (ok(a) && part) {
    const [,action,sought,plural,present,location]=part;
    const poss=owner[norm(a.actorSurface)];
    if (poss && norm(sought).startsWith(poss+" ") && norm(location).startsWith(poss+" ")) {
      const state={id:"referent-state",actorSurface:"one "+plural.slice(0,-1),predicate:"is",predicateLemma:"be",
        execution:"asserted",type:"state",prepPhrase:{prep:"in",object:location},prepRole:"location",clauseSpan:present};
      return {...graph,...connect({...a,clauseSpan:action,directObject:undefined,prepPhrase:{prep:"for",object:sought}},state,"temporal_simultaneous","while")};
    }
  }
  const nominal=a.clauseSpan.match(/^(.+? \b(?:makes? up|made up) ((?:a|an) (long|short) [\w'-]+(?: [\w'-]+)*) for ([\w'-]+(?: [\w'-]+)*)) and ((a|an) (short|long) one for ([\w'-]+(?: [\w'-]+)*))$/i);
  if (ok(a) && nominal && norm(nominal[3])!==norm(nominal[7])) {
    const [,primary,obj,,firstReceiver,alternate,article,size,secondReceiver]=nominal;
    const type=obj.split(" ").at(-1);
    if (/^(?:name|nickname|title)$/i.test(type) && norm(firstReceiver)!==norm(secondReceiver)) {
      const first={...a,clauseSpan:primary,directObject:obj,prepPhrase:{prep:"for",object:firstReceiver}};
      const second={...first,id:"resolved-nominal",directObject:`${article} ${size} ${type}`,
        prepPhrase:{prep:"for",object:secondReceiver},clauseSpan:alternate};
      return {...graph,...connect(first,second,"coordination","and")};
    }
  }
  const retention=a.clauseSpan.match(new RegExp(`^((?:he|she|they|i|we|my partner) (?:has|have) (${amount}) ([\\w'-]+(?: [\\w'-]+)*) open (on|in) ([\\w'-]+(?: [\\w'-]+)*)) and (will not close (?:any|them))$`,"i"));
  if (ok(a) && retention && count(retention[2])) {
    const [,source,value,object,prep,location,clauseSpan]=retention;
    const first={...a,clauseSpan:source,directObject:object,physicalState:"open",quantity:{value,count:count(value)},prepPhrase:{prep,object:location}};
    const second={id:"explicit-refusal",actorSurface:a.actorSurface,predicate:"close",predicateLemma:"close",
      directObject:object,execution:"refused",negation:true,clauseSpan};
    return {...graph,...connect(first,second,"coordination","and")};
  }
  return {...graph,events};
}
