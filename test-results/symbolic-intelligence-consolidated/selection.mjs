const words = (text) => text?.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const normalized = (text) => words(text).join(" ");
const phrase = (text, part) => Boolean(normalized(part)) &&
  (" "+normalized(text)+" ").includes(" "+normalized(part)+" ");
const stems = (text) => new Set(words(text).map(w=>w.replace(/(?:ing|ed|es|s)$/,"")));
const substantive = (word) => word.length > 3 && !/^(?:about|would|could|there|think|after|while|before|their|this|that|them|time|when|from|seems|imagine|imaginary|apparently|even|whole|still|into)$/i.test(word);
const motifRules = [
  ["screen timing",/\b(?:act|sequel|credits|curtain|cameo|scene|encore|opening number|laugh track|rehearsal|screen|show|episode|footage)\b/i],
  ["measurement",/\b(?:tally|countdown|measure|score|p95|statistic|volume knob|soundcheck|running time)\b/i],
  ["record keeping",/\b(?:paperwork|checklist|memo|official|notice|audit|inquiry|policy|small print|fine print|entry|column|inventory|report)\b/i],
  ["physical space",/\b(?:space|wardrobe|address|room|shelf|seating|capacity|doorstep|crossing|storage)\b/i],
  ["sound",/\b(?:broadcast|reception|soundtrack|channel|percussion|solo|orchestra|amplif\w*|choir|sound effect)\b/i],
  ["service",/\b(?:order|course|serving|menu|kitchen crew|portion)\b/i],
  ["travel",/\b(?:expedition|tour|itinerary|launch|takeoff|road|route|airline)\b/i],
  ["classification",/\b(?:dictionary|category|label|definition|verdict|court)\b/i],
];

function payoffParts(text, raw) {
  return text.split(/(?<=[.!?])\s+/).filter((part) => !phrase(raw,part));
}
function scopeConflict(text, contract) {
  for (const event of contract?.events ?? []) {
    if (!(event.execution==="omitted" || event.execution==="negated" ||
          event.execution==="unconfirmed" || event.execution==="refused" || event.execution==="requested")) continue;
    const verb=event.predicateLemma?.match(/^[a-z]+$/i)?.[0]?.toLowerCase();
    if (!verb || verb.length < 3) continue;
    const base = verb.replace(/e$/,"");
    const spelling = new Set([verb,verb+"s",verb+"es",verb+"ed",base+"ed",base+"ing",verb+"ing"]);
    for (const sentence of text.split(/[.!?]+/)) {
      if (phrase(contract.raw,sentence)) continue;
      const tokens=words(sentence);
      for (const [i,token] of tokens.entries()) {
        if (!spelling.has(token)) continue;
        const before=tokens.slice(0,i);
        const boundary=before.slice(-7).join(" ");
        if (/(?:^| )(?:not|no|never|without|missed|forgot\w*|omitted|refus\w*|asked|wants?|might|could|before|to|whether|until|instead)(?: |$)/i.test(boundary)) continue;
        // Require affirmative predication and a shared argument, not isolated
        // uses of a common verb inside a fictional payoff or quotation.
        if (/^(?:he|she|they|we|i|my partner)\b/i.test(sentence.trim()) &&
            (event.directObject ? phrase(sentence,event.directObject) : i<4)) return "asserted non-actual event";
      }
    }
  }
  return undefined;
}

export function rankPool(pool, contract, raw) {
  const evidence = new Set(words(raw).filter(substantive));
  const roles = [...new Set((contract?.events ?? []).flatMap((event)=>[
    event.directObject,event.prepPhrase?.object,event.reportedClaim,event.quantity?.value,event.time,
    event.physicalState,event.frequency,event.duration,
  ]).filter(x=>x && phrase(raw,x)))];
  const selection = [];
  const rejected = [];
  for (const item of pool) {
    const text=item.text;
    const reject=scopeConflict(text,contract);
    if (reject) { rejected.push({text,source:item.source,reason:reject});continue; }
    const payoff=payoffParts(text,raw).join(" ");
    const novel=words(payoff).filter(word=>substantive(word) && !evidence.has(word));
    const motif=motifRules.find(([,test])=>test.test(payoff))?.[0] ?? "";
    const generic=/\b(?:different memos|package deal|original decision and the side effect|whole incident back to its opening move|one activity wandered|a small human moment|took a little detour past the other|the credits had a head start)\b/i.test(payoff);
    const awkward=/\b(?:when eats|when rejects|has a split screen: [A-Z][a-z]*,|There[’']s bow)\b/.test(text) ||
      /(?:^|[.!?]\s+)(?:Update: |The amendment: )?(?:eats|rejects|vetoes|falls asleep)\b/i.test(text);
    if (!payoff || !novel.length || generic || awkward) {
      rejected.push({text,source:item.source,reason:awkward?"fragment":generic?"generic payoff":"no new payoff"});continue;
    }
    const roleCoverage=roles.filter(value=>phrase(text,value)).length;
    const anchor=words(text).filter(word=>evidence.has(word)).length;
    const extra=words(payoff).filter(word=>evidence.has(word)).length;
    selection.push({...item,features:{roleCoverage,anchor,extra,image:Number(Boolean(motif)),length:words(text).length,motif},
      payoff, signature: normalized(payoff)});
  }
  const ordered=selection.sort((a,b)=>b.features.roleCoverage-a.features.roleCoverage ||
    b.features.image-a.features.image || b.features.extra-a.features.extra ||
    b.features.anchor-a.features.anchor || a.features.length-b.features.length ||
    a.text.localeCompare(b.text));
  const picked=[];
  for (const item of ordered) {
    const repeat=picked.some((prior)=> {
      if (normalized(prior.text)===normalized(item.text) || prior.signature===item.signature) return true;
      if (prior.features.motif && prior.features.motif===item.features.motif) return true;
      const first=stems(prior.payoff), second=stems(item.payoff);
      const shared=[...first].filter(w=>substantive(w) && second.has(w) && !evidence.has(w));
      return shared.length>1 && shared.length>=Math.min(first.size,second.size)/2;
    });
    if (!repeat) picked.push(item);
    if (picked.length===3) break;
  }
  return {picked,ranked:ordered,rejected};
}
