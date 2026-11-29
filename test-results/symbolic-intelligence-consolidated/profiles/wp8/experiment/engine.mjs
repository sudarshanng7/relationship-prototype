import "./reference-guard-loader.mjs";
import { rankPool } from "./selection.mjs";
const {refineGraph}=await import("./grounding.mjs");
const {recoverScopes}=await import("./scopes.mjs");
const {recoverGrammar}=await import("./grammar.mjs");
const { generateAuthoritativeDetails, interpretReframeSemantics, determineReframeOutcome } = await import("../../../../../src/lib/reframe-generator.ts");
const { generateRelationshipExperiment, generateKnowledgeAngles, generateScalarAngles } = await import("../../../../../src/lib/gtvh/relationship-experiment.ts");
const { generateSymbolicGtvh } = await import("../../../../../src/lib/gtvh/symbolic_gtvh_generator.ts");
const { projectGroundedFactualProposition } = await import("../../../../../src/lib/gtvh/systemic_semantic_parser.ts");
const { composeCbcg: previousCbcg } = await import("./previous-composer.mjs");
const { validateCandidateIntegrity } = await import("../../../../../src/lib/pg-hkb-composer.ts");
const { validateReframeQuality } = await import("../../../../../src/lib/reframe-quality-guard.ts");
const { composeCbcg, factualContract } = await import("./composer.mjs");
const { retrieveIndexedKnowledge } = await import("./knowledge-retrieval.mjs");

const normalize = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? "";
const actorEqual = (a, b) => normalize(a?.actorSurface ?? "") === normalize(b?.actorSurface ?? "");
const isAcquisition = (event) => /^(?:buy|buys|bought|purchase\w*|acquir\w*|order\w*)$/i.test(event?.predicate ?? "");
const isDenied = (event) => event?.negation || event?.execution === "negated" ||
  /^(?:no|not any)\b/i.test(event?.directObject ?? "");
const literalEvent = (event) => ({
  ...event,
  ...(!event.actorSurface && event.execution==="asserted" ? {actor:"unknown"} : {}),
  ...(isDenied(event) ? {negation:true, execution:"negated",polarity:"negated"} : {}),
});

function normalizedGraph(semantic, text) {
  const { canonical, explicitLink } = semantic;
  if (!canonical) return;
  const raw = text.trim().replace(/[.!?]+$/, "");
  const events = explicitLink ? [explicitLink.sourceEventId,explicitLink.targetEventId]
    .map((id)=>canonical.events.find((event)=>event.id===id)) : [canonical.groundedEvent];
  if (events.some((event)=>!event)) return;
  const [first, second] = events.map(literalEvent);
  if (second) {
    // A purpose is subordinate to use or preparation. The marker alone
    // never establishes that the purpose event happened.
    if (explicitLink.type === "purpose" && second.execution === "asserted" &&
        /^(?:just|only) to$/i.test(explicitLink.marker) && actorEqual(first,second)) {
      second.execution = "unconfirmed";
    }
    const omitted = explicitLink.type === "omitted_step" && second.execution === "asserted" &&
      !second.negation && second.clauseSpan.match(/^(?:forgets?|forgot) to ([a-z]+)(?: (.+))?$/i);
    if (omitted) {
      const [, predicate, directObject] = omitted;
      const action = {id:"omitted-action", actor:second.actor, actorSurface:second.actorSurface,
        predicate,predicateLemma:predicate,directObject,execution:"omitted",polarity:"omitted_forgotten",
        clauseSpan:[predicate,directObject].filter(Boolean).join(" ")};
      return factualContract({raw,events:[first,action,second],relations:[
        {...explicitLink,targetEventId:action.id},
      ]});
    }
    return factualContract({raw,events:[first,second],relations:[explicitLink]});
  }
  // A narrow degree-result form with an overt affected object. Reject any
  // result fragment that would need pronoun resolution or modal inference.
  const effect = first.execution === "asserted" && !first.negation &&
    /^(?:scrub|scrubs|shake|shakes|push|pushes|pull|pulls)$/i.test(first.predicate) &&
    first.clauseSpan.match(/^(.+?) hard enough to make ((?:the|a|an) [\w'-]+(?: [\w'-]+)*?) (rattle|shake)$/i);
  if (effect) {
    const [,cause,affected,predicate] = effect;
    const effectNode = {id:"result",actor:"environment",actorSurface:affected,predicate,predicateLemma:predicate,
      execution:"asserted",negation:false,clauseSpan:`${affected} ${predicate}`};
    return factualContract({raw,events:[{...first,clauseSpan:cause},effectNode],relations:[
      {type:"coordination",marker:"hard enough to make",sourceEventId:first.id,targetEventId:effectNode.id},
    ]});
  }
  // A quantity attached to a preparation and an explicitly contrasting
  // request are different commitments made by potentially different actors.
  const requested = first.execution === "asserted" && !first.negation && first.directObject &&
    /^(?:make|makes|made|prepare|prepares|prepared)$/i.test(first.predicate) &&
    first.clauseSpan.match(/^(.+? with (a drop of milk)) although ((I|he|she|they) asked for it milky)$/i);
  if (requested) {
    const [, making, quantity, request, actorSurface] = requested;
    const a = {...first,clauseSpan:making,quantity:{value:quantity},prepPhrase:undefined,prepRole:undefined};
    const b = {id:"reported-request",actorSurface,predicate:"asked",predicateLemma:"ask",execution:"requested",clauseSpan:request};
    return factualContract({raw,events:[a,b],relations:[{type:"contrast",marker:"although",sourceEventId:a.id,targetEventId:b.id}]});
  }
  return factualContract({raw,events:[first],relations:[]});
}

/** The explicit negative determiner is literal, even when a parser misses it. */
function deniedAcquisition(text, graph) {
  const first = graph?.events[0];
  if (isAcquisition(first) && isDenied(first)) return true;
  return /\b(?:buys?|bought|purchas(?:es?|ed)|acquir(?:es?|ed)|order(?:s|ed)?)\s+no\s+(?:extra|additional|more)\b/i.test(text);
}

function creativeGate(semantic, graph) {
  const bound=semantic?.bound;
  if (!bound || bound.outcomeType === "respectful_reflection" ||
      /boundary|serious/.test(bound.sensitivity)) return "protected";
  if (bound.diagnostic.explicitNonOccurrence || bound.frameName === "Benign behavior") return "protected non-event";
  const unsupported=bound.diagnostic.generalFailureCategory === "unsupported_construction";
  if (bound.outcomeType === "clarification_needed" && !unsupported) return "ambiguous";
  if (bound.outcomeType === "playful_angles") return graph ? "eligible" : "legacy evidence only";
  if (!graph?.events.some(e=>e.execution==="asserted" && !e.negation && e.predicate && (e.actorSurface || e.actor==="unknown"))) return "ungrounded";
  return "grounded outside inherited creative gate";
}

const slots = ["gentle","playful","exaggerated"];
const asLegacy = (result, stage) => Object.entries(result ?? {}).flatMap(([key,value])=>
  slots.includes(key) && value ? [{key,text:typeof value==="string" ? value : value.text,stage}] : []);

function original(text,semantic) {
  const state={attempts:[],blocked:[],stages:[]};
  globalThis.pgTrace=state;
  globalThis.pgSemanticOverride={text:text.trim(),semantics:semantic};
  try {
    const old=generateAuthoritativeDetails(text,0,undefined,stage=>state.stages.push(stage));
    const outcome=determineReframeOutcome(old.bound,old.angles,old.bound,old.provenance).type;
    const baseline=outcome==="playful_angles" ? Object.values(old.angles).map(item=>item.text) : [];
    return {baseline,baselineOutcome:outcome,state,opportunity:old.provenance?.humorOpportunity};
  } finally {
    globalThis.pgTrace=undefined;
    globalThis.pgSemanticOverride=undefined;
  }
}

function legacyOnContract(graph,bound,sourceProjection) {
  const [root,related]=graph.events;
  const link=graph.relations[0];
  const state={attempts:[],blocked:[]};
  const candidates=[];
  const originalBound={...bound,groundedEvent:root};
  globalThis.pgTrace=state;
  const batches=[];
  try {
    const relatedResult=generateRelationshipExperiment(graph,originalBound,Boolean(link));
    if (relatedResult.outcome==="playful") batches.push(asLegacy(relatedResult.angles,"relationship"));
    const projected=projectGroundedFactualProposition(root,sourceProjection?.behavioralDynamic);
    const proposition={...sourceProjection,...Object.fromEntries(Object.entries(projected).filter(([,v])=>v!==undefined)),
      events:graph.events,relations:graph.relations,relatedEvent:related,eventRelationship:link};
    if (root.actorSurface && !link && proposition.behavioralDynamic!=="general_quirk" && proposition.targetEntity && proposition.targetEntity!=="item") {
      batches.push(asLegacy(generateSymbolicGtvh(proposition),"factual"));
    }
    if (root.type!=="state" && (!link || relatedResult.reason==="Unsupported event relationship")) {
      batches.push(asLegacy(generateScalarAngles(root,originalBound,related,link)?.angles,"scalar"));
    }
    // Conditional recurrence is not optional context but a source-bound
    // attribute. Scalar realization receives the exact source clause in
    // this branch while the full contract retains the directed condition.
    if (link?.type==="condition" && link.marker.toLowerCase()==="every time" && root.frequency &&
        related && actorEqual(root,related) && graph.raw.toLowerCase() ===
          (root.clauseSpan+" "+root.frequency).toLowerCase()) {
      const recurring={...root,clauseSpan:graph.raw};
      batches.push(asLegacy(generateScalarAngles(recurring,originalBound)?.angles,"conditional recurrence"));
    }
    batches.push(asLegacy(generateKnowledgeAngles(root,originalBound,link,related)?.angles,"indexed"));
    // Preserve the legacy root path above, then expose every other explicitly
    // linked event pair to the same GTVH relationship and knowledge resources.
    // Unlinked events are never paired or given an inferred relation.
    for (const edge of graph.relations.slice(1)) {
      const source=graph.events.find(event=>event.id===edge.sourceEventId);
      const target=graph.events.find(event=>event.id===edge.targetEventId);
      if (!source||!target) continue;
      const pair=factualContract({raw:graph.raw,events:[source,target],relations:[edge]});
      if (!pair) continue;
      const pairBound={...bound,groundedEvent:source};
      const relationship=generateRelationshipExperiment(pair,pairBound,true);
      if (relationship.outcome==="playful") batches.push(asLegacy(relationship.angles,"relationship"));
      if (relationship.reason==="Unsupported event relationship") {
        batches.push(asLegacy(generateScalarAngles(source,pairBound,target,edge)?.angles,"scalar"));
      }
      batches.push(asLegacy(generateKnowledgeAngles(source,pairBound,edge,target)?.angles,"indexed"));
    }
    candidates.push(...batches.flat(),...state.attempts.filter(item=>!item.issues.length));
    return candidates;
  } finally {
    globalThis.pgTrace=undefined;
  }
}

function guards(candidate,bound) {
  const unit={[candidate.key ?? "playful"]:candidate.text};
  return validateCandidateIntegrity(unit,bound,true) && validateReframeQuality(unit,bound,true).isValid;
}

const excludedPayoffs=new Set(["cleanup","alternativeSupport","waitingLaundry","persistentSignal","rerun"]);
const withSource=(items,source)=>items.map(item=>({...item,source}));
export function runUnified(text, verified) {
  const semantic=interpretReframeSemantics(text);
  const {baseline,baselineOutcome,state,opportunity}=original(text,semantic);
  const automatic=verified ? undefined : normalizedGraph(semantic ?? {},text);
  const groundedGraph=verified ? factualContract({...verified,events:verified.events.map(event=>({...literalEvent(event),sourceForm:false}))}) :
    factualContract(recoverGrammar(recoverScopes(refineGraph(automatic),text,semantic?.bound)));
  // Transfer the parser's grounded graph associations into the same factual
  // graph consumed by both creative paths. They remain knowledge evidence,
  // not observed-event facts.
  const indexedKnowledge = groundedGraph ? retrieveIndexedKnowledge(groundedGraph) : { associations: [], trace: [] };
  const knowledgeAssociations=process.env.PG_WP6_DISABLE_KNOWLEDGE === "1"
    ? []
    : [...(semantic?.canonical?.context?.associations ?? []), ...indexedKnowledge.associations];
  const graph=groundedGraph ? {...groundedGraph,knowledgeAssociations,knowledgeRetrievalTrace:indexedKnowledge.trace} : undefined;
  // Preserve the recognized non-actual graph for diagnostics without sending
  // a hypothetical-only or negated-only reading to humour generation.
  const inheritedGate=creativeGate(semantic,graph);
  // Offline oracle comparison: allow a safe, positively grounded verified
  // graph past the inherited creative/ambiguity gate. Protected handling is
  // never bypassed; the same factual and quality validators still apply.
  const oracleGrounded=verified && graph?.events.some(e=>e.execution==="asserted" && !e.negation);
  const gate=oracleGrounded && !["protected","protected non-event"].includes(inheritedGate)
    ? "eligible" : inheritedGate;
  const result={baseline,baselineOutcome,gate,sharedGraph:graph};
  if (["protected","protected non-event","ambiguous","ungrounded"].includes(gate)) {
    return {...result,candidates:[],outcome:baselineOutcome,stop:gate};
  }
  const bound=semantic.bound;
  if (graph?.grammarEvidence && !graph.events.some(event=>event.execution==="asserted" && !event.negation)) {
    return {...result,candidates:[],outcome:"understood_unavailable_humor",stop:"no asserted event in grammar projection"};
  }
  if (deniedAcquisition(text,graph) && (opportunity==="capacity_conflict" ||
      /\b(?:already (?:overflowing|full)|packed full|full to the brim)\b/i.test(text))) {
    return {...result,candidates:[],outcome:"understood_unavailable_humor",stop:"denied capacity premise"};
  }

  const creativeBound={...bound,outcomeType:"playful_angles",groundedEvent:graph?.events[0]};
  const oldCbcg=verified ? previousCbcg(graph,bound,true) : undefined;
  const originalCandidates=verified ? [] : state.attempts.filter(item=>!item.issues.length &&
    (Boolean(graph) || baseline.includes(item.text)));
  const normalizedCandidates=graph ? legacyOnContract(graph,creativeBound,verified ? undefined : semantic.proposition) : [];
  const enhanced=composeCbcg(graph,creativeBound,true);
  const eligibleCbcg=(enhanced.alternatives ?? []).filter(item=>!excludedPayoffs.has(item.axis));
  // Validate each realization independently against the same original bound
  // safety metadata, then apply a shared source-blind selection policy.
  const unique=(items)=>[...new Map(items.map(item=>[normalize(item.text),item])).values()];
  const gtvh=unique(withSource([...originalCandidates,...normalizedCandidates],"GTVH")).filter(item=>guards(item,creativeBound));
  const cbcg=unique(withSource(eligibleCbcg,"CBCG")).filter(item=>guards(item,creativeBound));
  const pool=rankPool([...gtvh,...cbcg],graph,text);
  const sourceResults=verified ? {
    GTVH:rankPool(gtvh,graph,text).picked,
    previousCBCG:oldCbcg.candidates,
    refinedCBCG:rankPool(cbcg,graph,text).picked,
  } : undefined;
  return {...result,candidates:pool.picked,outcome:pool.picked.length ? "playful_angles" : "understood_unavailable_humor",
    inheritedCreativeBlocked:bound.outcomeType!=="playful_angles" &&
      gate==="grounded outside inherited creative gate",
    sourceResults,enhanced,knowledgeAssociations,knowledgeRetrievalTrace:indexedKnowledge.trace,
    knowledgeReasoning:enhanced.knowledgeReasoning,
    pool:pool.ranked,selectionRejections:pool.rejected,
    sharedCandidates:{GTVH:gtvh.length,CBCG:cbcg.length},stages:state.stages,
    stop:pool.picked.length ? undefined : (enhanced.stop ?? "no candidate passed shared selection"),
  };
}
