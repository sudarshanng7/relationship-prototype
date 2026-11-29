import { implicitActorAllowed } from "./scopes.mjs";
import { RUNTIME_KNOWLEDGE_BUNDLE as bundle } from "../../../../../src/lib/compiled-knowledge-data.ts";
import { identifyBehavioralRelationship } from "../../../../../src/lib/semantic-parser.ts";
import { validateCandidateIntegrity } from "../../../../../src/lib/pg-hkb-composer.ts";
import { validateReframeQuality } from "../../../../../src/lib/reframe-quality-guard.ts";
import { deriveFunctionalOpportunities, verifiedContrastOpportunity } from "./functional-reasoning.mjs";

const { mechanisms, metaphors, constructions } = bundle.entities;
const asserted = (event) => event?.execution === "asserted" && !event.negation;
const lower = (text) => (text ?? "").toLowerCase();
const cap = (text) => text[0].toUpperCase() + text.slice(1);
const vocabulary = (text) => lower(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const contains = (source, span) => (" " + vocabulary(source).join(" ") + " ").includes(" " + vocabulary(span).join(" ") + " ");
const safeRole = (role, raw) => typeof role === "string" && role.trim() && !/[.!?;“”\n]/.test(role) && contains(raw, role);
const initial = (text) => text.replace(/^([A-Z])(?=[a-z])/, (letter) => letter.toLowerCase()).replace(/^i\b/, "I");
const cleanClause = (text) => String(text ?? "").trim().replace(/[.!?]+$/g, "");
const freeze = (value) => {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};

export function factualContract(graph) {
  if (!graph?.raw || !graph.events?.length) return;
  const graphCopy = structuredClone(graph);
  const ids = new Set(graphCopy.events.map(({ id }) => id));
  if (ids.size !== graphCopy.events.length || graphCopy.relations.some((edge) =>
    !ids.has(edge.sourceEventId) || !ids.has(edge.targetEventId) || edge.sourceEventId === edge.targetEventId)) return;
  if (graphCopy.events.some(node => (!node.actorSurface && !implicitActorAllowed(node)) || !safeRole(node.clauseSpan, graphCopy.raw))) return;
  return freeze(graphCopy);
}

const role = (event, value, realization) => ({ id: event.id, value, realization });
const loc = (event) => event.prepPhrase && `${event.prepPhrase.prep} ${event.prepPhrase.object}`;
const amount = (event) => event.quantity?.value;
const opportunity = (axis, expectation, ...roles) => ({ axis, expectation, roles });
const textRoles = (axis, expectation, event) => opportunity(axis, expectation, role(event, event.clauseSpan));

const knowledgeRole = (event, value, association) => ({
  id: event.id, value, evidence: "knowledge", mention: association.mention,
  relation: association.relation,
});
const normalizedFunctionTokens = (text) => vocabulary(text).map((token) => {
  const fixed = {
    storage: "store", storing: "store", stored: "store", preservation: "preserve",
    preserving: "preserve", ingestion: "eat", eating: "eat", eats: "eat",
    drinking: "drink", drinks: "drink", washing: "wash", washed: "wash",
    frying: "fry", fried: "fry", sautéing: "saute", sauteing: "saute",
    cutting: "cut", bedding: "bed",
  }[token];
  if (fixed) return fixed;
  if (token.length > 5 && token.endsWith("ing")) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith("ed")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s")) return token.slice(0, -1);
  return token;
});
const overlapsFunction = (expected, actual) => {
  const actualTokens = new Set(normalizedFunctionTokens(actual));
  return normalizedFunctionTokens(expected).some((token) => actualTokens.has(token));
};
const functionAsActivity = (text) => {
  const [verb, ...rest] = String(text ?? "").replace(/^to\s+/i, "").split(/\s+/);
  if (!verb) return text;
  const irregular = { be:"being", have:"having", make:"making", take:"taking", use:"using",
    lie:"lying", die:"dying", tie:"tying", run:"running", sit:"sitting", put:"putting" };
  let form = irregular[verb.toLowerCase()];
  if (!form) {
    const lowerVerb = verb.toLowerCase();
    form = lowerVerb.endsWith("ie") ? `${verb.slice(0,-2)}ying` :
      lowerVerb.endsWith("e") ? `${verb.slice(0,-1)}ing` :
      /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(lowerVerb) ? `${verb}${verb.at(-1)}ing` : `${verb}ing`;
  }
  return [form, ...rest].join(" ");
};

// Functional roles are compared as a set. A source can legitimately support
// several synonymous or complementary functions; one matching edge is enough
// to establish compatibility with an explicitly stated purpose.
const functionFamilies = [
  { id: "storage_and_retention", terms: new Set(["store", "storage", "keep", "retain", "preserve", "preservation", "contain", "hold", "holding"]) },
  { id: "food_preparation", terms: new Set(["cook", "bake", "fry", "roast", "saute", "prepare", "heat", "warm"]) },
  { id: "cleaning", terms: new Set(["wash", "clean", "rinse", "scrub", "sanitize"]) },
  { id: "movement", terms: new Set(["carry", "move", "transport", "take", "bring", "deliver"]) },
  { id: "cutting_and_shaping", terms: new Set(["cut", "slice", "chop", "trim", "shape"]) },
];
const constrainedDomains = [
  { id: "food", terms: new Set(["food", "foods", "leftover", "leftovers", "meal", "meals", "dinner", "lunch", "breakfast", "snack", "snacks", "ingredient", "ingredients", "coffee", "tea", "milk", "cocoa"]) },
  { id: "documents", terms: new Set(["book", "books", "paper", "papers", "document", "documents", "letter", "letters", "labels"]) },
];
function functionDomainCompatible(expected, actual) {
  const expectedWords = new Set(vocabulary(expected));
  const actualWords = new Set(vocabulary(actual));
  for (const domain of constrainedDomains) {
    if ([...domain.terms].some((term) => expectedWords.has(term))) {
      if (![...domain.terms].some((term) => actualWords.has(term))) return false;
    }
  }
  return true;
}
const functionRelation = (expected, actual) => {
  if (!functionDomainCompatible(expected, actual)) return undefined;
  if (overlapsFunction(expected, actual)) return "synonymous_or_lexically_compatible";
  const expectedTokens = normalizedFunctionTokens(expected);
  const actualTokens = normalizedFunctionTokens(actual);
  const expectedFamily = functionFamilies.find((family) => expectedTokens.some((token) => family.terms.has(token)));
  const actualFamily = functionFamilies.find((family) => actualTokens.some((token) => family.terms.has(token)));
  return expectedFamily && actualFamily && expectedFamily.id === actualFamily.id
    ? "complementary_function"
    : undefined;
};
const recognizedPurpose = (purpose) => normalizedFunctionTokens(purpose).some((token) =>
  token.length > 2 && Object.hasOwn(bundle.indexes.lexical, token));

/** Turn an explicitly stated alternative use into a plan only when graph
 * knowledge supplies a factual ordinary function for the same entity. */
function knowledgeFunctionOpportunities(graph) {
  const trace = [];
  const opportunities = [];
  for (const event of graph.events ?? []) {
    const actual = event.prepPhrase?.object;
    const explicitUse = asserted(event) && event.predicateLemma === "use" &&
      ["function", "purpose"].includes(event.prepRole) && actual &&
      ["as", "to"].includes(event.prepPhrase?.prep);
    const eventKnowledge = (graph.knowledgeAssociations ?? []).filter((association) =>
      association.evidence === "knowledge" && (association.eventId === event.id ||
        (!association.eventId && association.relation === "used_for" && contains(event.directObject, association.mention))));
    if (!explicitUse) {
      if (eventKnowledge.length) trace.push({ eventId: event.id, decision: "retrieved_but_no_explicit_function_comparison",
        knowledge: eventKnowledge.map(({ mention, relation, concept, groundedRole }) => ({ mention, relation, concept, groundedRole })) });
      continue;
    }
    const matching = eventKnowledge.filter((association) => association.relation === "used_for" &&
      (association.groundedRole === "actor" ? contains(event.actorSurface, association.mention) :
        association.groundedRole === "object" ? contains(event.directObject, association.mention) :
          contains(event.directObject, association.mention)));
    if (!matching.length) {
      if (eventKnowledge.length) trace.push({ eventId: event.id, decision: "retrieved_but_no_matching_used_for_role",
        knowledge: eventKnowledge.map(({ mention, relation, concept, groundedRole }) => ({ mention, relation, concept, groundedRole })) });
      continue;
    }
    const comparisons = matching.map((association) => ({
      association,
      relation: functionRelation(association.concept, actual),
    }));
    const compatible = comparisons.filter((entry) => entry.relation);
    const decision = compatible.length ? "compatible_function_set" :
      !recognizedPurpose(actual) ? "unrecognized_purpose_abstained" : "distinct_explicit_function";
    trace.push({
      eventId: event.id,
      mention: matching[0].mention,
      explicitUse: actual,
      decision,
      functions: comparisons.map(({ association, relation }) => ({
        relation: association.relation, expectedFunction: association.concept, match: relation ?? "distinct",
      })),
      compatibleFunctions: compatible.map(({ association, relation }) => ({ function: association.concept, relation })),
    });
    // A single compatible or complementary function defeats an edge-local
    // mismatch. Unknown purpose wording is not evidence of comic opposition.
    if (decision !== "distinct_explicit_function") continue;
    const ordinary = comparisons[0].association;
    opportunities.push({
      axis: "functionalRoleChange",
      expectation: `the known function set for ${matching[0].mention} contrasts with its explicitly stated use ${actual}`,
      roles: [
        role(event, event.directObject),
        knowledgeRole(event, ordinary.concept, ordinary),
        role(event, actual, "gerund"),
      ],
      knowledgeSupport: {
        mention: ordinary.mention, relation: ordinary.relation,
        expectedFunction: ordinary.concept,
        relatedFunctions: matching.map((association) => association.concept),
        evidence: ordinary.evidence,
      },
    });
  }
  return { opportunities, trace };
}

// Each operator describes an expected function separately from the observed
// spans. Its output is a relation and typed bindings, never output prose.
function existing(graph, bound) {
  const [a,b] = graph.events;
  const edge = graph.relations[0];
  const kind = edge && b && identifyBehavioralRelationship(a,b,edge,bound.humorOpportunity);
  const found = [];
  // The semantic resolver already classifies these relation families. Use
  // those grounded classes instead of requiring composer-local phrase lists.
  if (kind === "omission" && asserted(a) && b.execution === "omitted" && edge.type === "omitted_step") {
    const operation = /\b(?:fills?|filled|loads?|loaded)\b/i.test(a.predicate) &&
      /\b(?:washing machine|washer|dishwasher)\b/i.test(a.directObject) &&
      /^(?:press(?:ing)? start|start(?:ing)? it)$/i.test(b.clauseSpan);
    const portion = /\b(?:last|remaining|leftover)\b/i.test(a.clauseSpan) &&
      /\b(?:eat\w*|finish\w*|takes?|took|polishes off)\b/i.test(a.clauseSpan) &&
      /^(?:ask(?:ing)?|check(?:ing)?)\b/i.test(b.clauseSpan);
    const content=(text)=>new Set(vocabulary(text).filter(word=>word.length>2&&!/^(?:the|and|for|with|from|that|this|then|into|onto|without)$/.test(word)));
    const left=content(a.directObject??a.clauseSpan),right=content(b.referent??b.directObject??"");
    const sharedEntity=[...left].some(word=>right.has(word)||right.has(word.replace(/s$/,"")));
    // An explicit omission marker alone does not mean the omitted act
    // completes the same task. Require a shared affected entity or a
    // separately grounded functional pattern already supported above.
    const isAlternative=/^(?:instead of|rather than)$/i.test(edge.marker);
    if (!isAlternative&&(sharedEntity||operation||portion)) found.push(opportunity("omission", "an explicitly completed step is linked to an explicitly omitted follow-through", role(a,a.clauseSpan),role(b,b.clauseSpan)));
    if (portion) found.push(opportunity("allocationCheck", "allocation of a named remaining portion without the stated check", role(a,a.clauseSpan),role(b,b.clauseSpan)));
    if (operation) found.push(opportunity("omission", "a preparatory step and its omitted follow-through", role(a,a.clauseSpan),role(b,b.clauseSpan)));
  }
  if (["contradiction","double_standard","preference"].includes(kind) &&
      asserted(a) && (asserted(b) || b.execution === "refused") &&
      a.reportedClaim && /^(?:but|yet|and then|although|even though)$/i.test(edge.marker)) {
    found.push(opportunity("claim", "a reported expectation and a grounded contrasting action", role(a,a.reportedClaim),role(b,b.clauseSpan),role(a,a.actorSurface)));
  }
  if (kind === "disproportion" && edge.type === "purpose" && asserted(a) && b.execution === "unconfirmed" &&
      (amount(a) || a.duration || a.polarity === "excessive")) {
    found.push(opportunity("resources", "explicit effort or resources contrasted with an unconfirmed purpose", role(a,amount(a)??a.duration??a.clauseSpan),role(b,b.directObject??b.clauseSpan)));
  }
  if (kind === "interference" && edge.type === "temporal_simultaneous" && asserted(a) && asserted(b)) {
    found.push(opportunity("overlap", "two grounded concurrent activities with a recognized functional conflict", role(a,a.clauseSpan),role(b,b.clauseSpan)));
  }
  if (kind === "search_overlap" && asserted(a) && asserted(b)) {
    const sought=a.prepPhrase?.object??a.directObject;
    const located=b.directObject??b.actorSurface;
    if (sought&&located) found.push(opportunity("search", "a search overlaps with an explicitly located member of the sought set", role(a,sought),role(b,located),role(b,loc(b)??b.clauseSpan)));
  }
  if (kind === "capacity_conflict" && asserted(a) && asserted(b) && a.directObject && b.actorSurface && b.physicalState) {
    found.push(opportunity("capacity", "new object needs space where storage is already reported full", role(a,a.directObject),role(b,b.clauseSpan)));
  }
  if (kind === "disproportion" && edge?.type === "purpose" && asserted(a) && b.execution === "unconfirmed") {
    found.push(opportunity("resources", "resources support a purpose whose completion is unconfirmed", role(a,amount(a)),role(b,b.directObject)));
  }
  if (asserted(a) && a.reportedClaim && /does not count as|doesn't count as/i.test(a.reportedClaim) && !b) {
    found.push(opportunity("classification", "reported category boundary, without judging whether it is true", role(a,a.reportedClaim)));
  }
  return found;
}

const operations = [
  function resultFromForce(a,b,edge) {
    if (asserted(a) && asserted(b) && b.actorSurface && /^(?:hard enough to make|enough for)$/i.test(edge.marker)) {
      if (/rattle|shake/i.test(b.predicate)) return opportunity("physicalEffect","applied force is registered by a different object",role(a,a.clauseSpan),role(b,b.clauseSpan));
      if (/hear/i.test(b.predicate)) return opportunity("audibleReach","the sound reaches the explicitly named listener or location",role(a,a.clauseSpan),role(b,loc(b)));
    }
  },
  function occupiedSearch(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "temporal_simultaneous" || !/^(?:hunt|search|look)$/i.test(a.predicateLemma)) return;
    const sought = a.prepPhrase?.prep === "for" && a.prepPhrase.object;
    const part = (b.actorSurface ?? "").replace(/^(?:one|an?|the) /i,"");
    const sameItem = sought && vocabulary(sought).some((word) => word === part.toLowerCase() || word === part.toLowerCase() + "s");
    const possessive = {he:"his",she:"her",they:"their",i:"my"}[lower(a.actorSurface)];
    if (sameItem && possessive && lower(sought).startsWith(possessive + " ") && lower(loc(b)).startsWith("in " + possessive + " ")) {
      return opportunity("search","search for a collection while one matching item is already with the searcher",role(a,sought),role(b,contains(b.clauseSpan,b.actorSurface) ? b.actorSurface : b.clauseSpan.match(/^one\b/i)?.[0]),role(b,loc(b)));
    }
  },
  function competingActions(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "temporal_simultaneous") return;
    if (/\bthermostat\b/.test(lower(a.directObject)) && /\bto cool down\b/.test(lower(b.clauseSpan)) && /turns? up/i.test(a.predicate)) {
      return opportunity("opposition","heating control and explicitly stated cooling purpose move in opposing directions",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (/\b(?:phone|work) call\b/i.test(b.clauseSpan) && a.actorSurface && b.actorSurface && lower(a.actorSurface) !== lower(b.actorSurface)) {
      return opportunity("overlap","two participants concurrently occupy different conversation contexts",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function statedThenObserved(a,b,edge) {
    if (asserted(a) && asserted(b) && a.reportedClaim && a.actorSurface && lower(a.actorSurface) === lower(b.actorSurface) &&
        /^(?:and then|but)$/i.test(edge.marker) &&
        (/\bany\b/i.test(a.reportedClaim) && /reject|veto/i.test(b.predicate) ||
         /\bnot want\b/i.test(a.reportedClaim) && /eat|take/i.test(b.predicate))) {
      return opportunity("claim","stated preference or openness followed by contrary behavior; a statement is not a world fact",role(a,a.clauseSpan),role(b,b.clauseSpan),role(a,a.actorSurface));
    }
  },
  function timing(a,b,edge) {
    if (asserted(a) && asserted(b) && /falls? asleep/i.test(b.predicate) && /\bopening credits\b/i.test(b.time)) {
      return opportunity("earlyExit","viewing ended before the named introductory stage finished",role(a,a.directObject),role(b,b.clauseSpan));
    }
    if (asserted(a) && b?.execution === "unconfirmed" && /laugh/i.test(a.predicate) &&
        /\bown (?:pun|joke)\b/i.test(a.clauseSpan) && edge.marker === "before") {
      return opportunity("earlyReaction","reaction before completion, same performance without assuming completion",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (asserted(a) && asserted(b) && /goodbye/i.test(a.directObject) && /keeps? talking/i.test(b.predicate) && b.duration) {
      return opportunity("extendedClose","closing signal followed by stated additional duration",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function repeated(a) {
    if (!asserted(a) || !a.directObject) return;
    if (/sets?/i.test(a.predicate) && /\balarms?\b/i.test(a.directObject) && amount(a) && /\bapart\b/i.test(a.time)) {
      return opportunity("spacing","multiple alarm cues with explicit spacing, no wake-up inferred",role(a,`${amount(a)} ${a.directObject}`),role(a,a.time),role(a,a.frequency));
    }
    if (/\bsame\b/i.test(a.directObject) && a.frequency && /tell|told|replay|watch/i.test(a.predicate)) {
      return opportunity("rerun","repeated delivery of explicitly identical material",role(a,a.directObject),role(a,a.frequency));
    }
  },
  function stateAndPlace(a) {
    if (!asserted(a) || !a.directObject || !loc(a)) return;
    if (/\bempty\b/i.test(a.directObject) && /leave|put back|return/i.test(a.predicateLemma)) {
      return textRoles("empty","a container with no contents still occupies storage space",a);
    }
    if (/\b(?:sticky|dirty)\b/i.test(a.directObject) && /\b(?:tap|sink)\b/i.test(loc(a)) && /leave/i.test(a.predicateLemma)) {
      return textRoles("cleanup","used items are positioned near the means of cleaning; no omission claimed",a);
    }
    if (/\bacross\b/i.test(loc(a)) && /\b(?:doorway|entrance)\b/i.test(loc(a))) {
      return textRoles("obstruction","items in the path of a passage, without claiming actual obstruction",a);
    }
  },
  function packing(a) {
    if (asserted(a) && /pack/i.test(a.predicateLemma) && amount(a) && /\b(?:shirts|outfits|shoes)\b/i.test(a.directObject) &&
        /\bone (?:night|day)\b/i.test(loc(a))) {
      return opportunity("packing","inventory contrasted with a short explicit itinerary, no use of items presumed",role(a,`${amount(a)} ${a.directObject}`),role(a,loc(a)));
    }
  },
  function leftover(a) {
    if (asserted(a) && /put back|return/i.test(a.predicateLemma) && /only .* left/i.test(amount(a))) {
      return opportunity("remnant","a tiny reported remainder receives a full container's storage",role(a,a.directObject),role(a,amount(a)));
    }
  },
  function pendingState(a,b) {
    if (!asserted(a) || !asserted(b) || !b.physicalState || !/leave/i.test(b.predicateLemma)) return;
    if (/off|greasy/i.test(b.physicalState)) return opportunity("residue","action leaves a specified component in a contrasting state",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function anticipatoryRepetition(a,b,edge) {
    if (asserted(a) && b?.execution === "unconfirmed" && edge.marker === "before" &&
        /\btimes\b/i.test(a.frequency) && /taste|check|try/i.test(a.predicate)) {
      return opportunity("rehearsal","repeated previews before an explicitly subsequent action; subsequent completion unconfirmed",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function purposefulResources(a,b,edge) {
    if (asserted(a) && b?.execution === "unconfirmed" && !b.negation && edge.type === "purpose" &&
        /^(?:just|only) to$/i.test(edge.marker) && /^(?:use|uses)$/i.test(a.predicateLemma) &&
        amount(a) && /^(?:an?|one) /i.test(b.directObject)) {
      return opportunity("resources","explicitly restricted purpose with counted resources; completion unconfirmed",role(a,amount(a)),role(b,b.directObject));
    }
  },
  function alternativeSupport(a,b,edge) {
    if (asserted(a) && b?.execution === "omitted" && /^(?:instead of|rather than)$/i.test(edge.marker) &&
        /hang/i.test(b.predicateLemma) && /\b(?:chair|shower|floor|sofa)\b/i.test(loc(a))) {
      return opportunity("alternativeSupport","an explicit location instead of hanging the object",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function unattendedSignal(a,b,edge) {
    if (asserted(a) && asserted(b) && /^(?:playing|beeping|on)$/i.test(a.physicalState) &&
        lower(a.actorSurface) === lower(b.actorSurface) && /^(?:after|while)$/i.test(edge.marker) &&
        /going to bed|goes out|gets dressed/i.test(b.clauseSpan)) {
      return opportunity("persistentSignal","signal continues across named activity, audience unknown",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function triggeredRitual(a,b,edge) {
    if (asserted(a) && asserted(b) && edge.marker === "every time" && /^(?:a little bow|a bow)$/i.test(a.directObject)) {
      return opportunity("ceremony","an everyday trigger gets a ceremonial reaction",role(a,a.directObject),role(b,b.clauseSpan));
    }
  },
  function wetLoad(a,b,edge) {
    if (asserted(a) && asserted(b) && edge.marker === "and" && /\b(?:damp|wet)\b/i.test(b.physicalState) &&
        /^until /i.test(b.time) && /\b(?:drum|washer)\b/i.test(loc(b))) {
      return opportunity("waitingLaundry","laundry remains in equipment until an explicit time",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function requestedAmount(a,b,edge) {
    if (asserted(a) && b?.execution === "requested" && edge.marker === "although" &&
        /\bmilky\b/i.test(b.clauseSpan) && /^a drop of milk$/i.test(amount(a))) {
      return opportunity("orderMismatch","reported request contrasts with explicit minimal amount",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function asymmetricWait(a,b,edge) {
    if (asserted(a) && asserted(b) && edge.marker === "while" && /^by the door$/i.test(loc(a)) &&
        lower(a.actorSurface) !== lower(b.actorSurface) && b.duration && /choos/i.test(b.predicate)) {
      return opportunity("asymmetricWait","one actor at an exit while another spends an explicit duration choosing",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function coordinatedVoices(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "temporal_simultaneous") return;
    const voice = a.clauseSpan.match(/(?:sing[s]?|sang) about (.+)$/i)?.[1];
    if (voice && lower(a.actorSurface)===lower(b.actorSurface) &&
        (contains(b.clauseSpan,voice) || /^doing it$/i.test(b.clauseSpan))) {
      return opportunity("selfSoundtrack","one activity is both the subject of a song and what is happening",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (/\b(?:duck|trumpet|goose|squeak) noise\b/i.test(a.directObject) &&
        /\b(?:bills|budget|rent payments|accounts)\b/i.test(b.clauseSpan)) {
      return opportunity("registerClash","an animal or instrument sound intrudes into named financial work",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function measuredDecision(a,b) {
    if (b || !asserted(a) || !a.duration || !a.directObject ||
        !/^(?:settle on|choose|decide on|pick)$/i.test(a.predicateLemma)) return;
    return opportunity("decisionRuntime","explicit decision duration versus a bounded selection",role(a,a.clauseSpan),role(a,a.duration),role(a,a.directObject));
  },
  function distinctRoleAllocation(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "coordination" ||
        lower(a.predicateLemma) !== lower(b.predicateLemma) || !/make up/i.test(a.predicateLemma) ||
        !/\blong\b/i.test(a.directObject) || !/\bshort\b/i.test(b.directObject) ||
        !loc(a) || !loc(b) || lower(loc(a))===lower(loc(b))) return;
    return opportunity("roleAllocation","same naming action assigns explicitly different sizes to named recipients",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function boundedViewing(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "temporal_simultaneous" ||
        !/\b(?:loud|loudly)\b/i.test(a.intensity) ||
        !/\b(?:phone|call)\b/i.test(a.clauseSpan) ||
        !/^read/i.test(b.predicate) || lower(a.actorSurface)===lower(b.actorSurface)) return;
    return opportunity("soundAndSilence","an audible call takes place alongside a separately grounded reading activity",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function extendedRetention(a,b) {
    if (!asserted(a) || !a.quantity || !/\btabs?\b/i.test(a.directObject) ||
        !/\bopen\b/i.test(a.clauseSpan) || b?.execution !== "refused" || !/^close/i.test(b.predicate)) return;
    return opportunity("retention","counted open items paired with an explicit refusal to close them",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function scaleAndSubject(a,b) {
    if (b || !asserted(a) || !a.duration || !a.directObject ||
        !/^(?:explain|explaining|describe|describing)$/i.test(a.predicateLemma)) return;
    if (/\b(?:minute|hour)s?\b/i.test(a.duration)) {
      return opportunity("extendedExplanation","a specifically named subject receives the stated duration of explanation",role(a,a.directObject),role(a,a.duration));
    }
  },

  function navigationDetour(a,b,edge) {
    if (!asserted(a)||!asserted(b)||edge.type!=="coordination"||!/^argu|^debat/i.test(a.predicate)||
        !/\b(?:navigation|satnav|GPS)\b/i.test(a.prepPhrase?.object)||
        !/^tak|^took/i.test(b.predicate)||!/\bdetour\b/i.test(b.directObject)) return;
    return opportunity("navigationDetour","explicit dispute with a navigation aid and a stated detour; causation unconfirmed",role(a,a.prepPhrase.object),role(b,b.directObject));
  },
  function quantityAndCue(a,b,edge) {
    if (!asserted(a)||!asserted(b)||edge.type!=="coordination"||!/^set$/i.test(a.predicateLemma)||
        !/\b(?:alerts?|alarms?)\b/i.test(a.directObject)||!a.quantity?.value ||
        !/\bsnooze\b/i.test(b.clauseSpan)||!/\b(?:each|every single|all)\b/i.test(b.clauseSpan)) return;
    return opportunity("cueDeferral","every explicit cue was deferred; time window and quantity stay in its source clause",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function competingErrand(a,b,edge) {
    if (!asserted(a)||!asserted(b)||edge.type!=="contrast"||!b.purposeClause ||
        !/\b(?:every single|all the|the whole)\b/i.test(a.clauseSpan)||
        !/\bonly (?:came|went) in to\b/i.test(b.clauseSpan)) return;
    return opportunity("competingErrand","exhaustive actual route against an explicitly restricted errand; purchase remains intended",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function lingeringState(a,b,edge) {
    if (!asserted(a)||!asserted(b)||!b.physicalState||edge.type!=="coordination"||edge.marker!=="") return;
    if (/^(?:glowing(?: like .+)?|lit|switched on)$/i.test(b.physicalState) && /\b(?:bulbs?|lights?|lamps?)\b/i.test(b.directObject)) {
      return opportunity("lingeringLight","departure contrasted with illumination still visible",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (/open/i.test(b.physicalState) && /\b(?:drawers?|doors?|cabinets?|cupboards?)\b/i.test(b.directObject)) {
      return opportunity("lingeringOpening","departure leaves a named storage opening behind",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (/^(?:rolled|bunched) into /i.test(b.physicalState) && /\b(?:blankets?|throws?)\b/i.test(b.directObject)) {
      return opportunity("lingeringShape","departure leaves fabric with an explicitly named unusual shape",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function movingSound(a,b,edge) {
    if (!asserted(a)||!asserted(b)||edge.type!=="temporal_simultaneous"||
        !/\b(?:calls?|speakerphone)\b/i.test(a.directObject)||
        a.prepPhrase?.prep!=="at"||!/\b(?:stadium|concert|rock|full|maximum)\b.*\bvolume$/i.test(a.prepPhrase.object)||
        !/^(?:walk|wander|move|pace)/i.test(b.predicateLemma)) return;
    return opportunity("movingSound","specified high call volume and simultaneous locomotion; performance space remains figurative",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function projectedLabel(a,b,edge) {
    if (!asserted(a)||!asserted(b)||edge.type!=="coordination"||!/^pour/i.test(a.predicate)||
        !/\b(?:tiny|small|little) (?:splash|drops?)\b/i.test(a.directObject)||
        !/^calls? it (?:an?|the) (?:authentic|artisan|proper)\b/i.test(b.clauseSpan)) return;
    return opportunity("labelSize","explicitly small ingredient and grand description; classification remains attributed",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },

];

function graphOpportunities(graph,bound,enabledOps) {
  const found=[];
  const add=(items)=>{for(const item of items??[]) if(item) found.push(item);};
  const linked=new Set();
  for(const edge of graph.relations??[]) {
    const a=graph.events.find(event=>event.id===edge.sourceEventId);
    const b=graph.events.find(event=>event.id===edge.targetEventId);
    if(!a||!b) continue;
    linked.add(a.id);linked.add(b.id);
    const pair={raw:graph.raw,events:[a,b],relations:[edge]};
    add(existing(pair,bound));
    for(const operator of enabledOps) add([operator(a,b,edge)]);
  }
  // Unary knowledge applies to every grounded event, including events outside
  // the first link. No relation is invented between unconnected events.
  for(const event of graph.events) {
    const single={raw:graph.raw,events:[event],relations:[]};
    add(existing(single,bound));
    for(const operator of enabledOps) add([operator(event,undefined,{})]);
  }
  const unique=new Map();
  for(const item of found) {
    const key=JSON.stringify({axis:item.axis,roles:item.roles});
    if(!unique.has(key)) unique.set(key,item);
  }
  return [...unique.values()];
}

// Analogy tuples bind a source opposition to a creative-domain relation.
// Each mapping chooses a compatible mechanism and family, with a declared
// narrative strategy and a typed surface realization. The inventory is finite
// and every mapping across an opportunity is tried at most once.
const broadcast = "meta_public_broadcasting";
const admin = "meta_fictional_administration";
const culinary = "meta_culinary_minimalism";
const sound = "mech_scale_acoustic_distortion";
const parody = "mech_observational_parody";
const minimal = "mech_understatement_minimalism";
const personify = "mech_harmless_personification";
const anticlimax = "mech_timing_anticlimax";
const mapping = (mechanism, family, narrative, image, realize) => ({ mechanism,family,narrative,image,realize });
const functionalRoleConstructions = Object.freeze({
  wp6_second_shift: Object.freeze({ mechanism: "mech_unexpected_profession", family: broadcast,
    name: "Second-shift role recast", analogy: "public bulletin" }),
  wp6_duty_register: Object.freeze({ mechanism: minimal, family: admin,
    name: "Duty-register recast", analogy: "fictional administration" }),
  wp6_regular_slot: Object.freeze({ mechanism: parody, family: broadcast,
    name: "Regular-slot recast", analogy: "broadcast schedule" }),
});
const images = {
  omission: [
    mapping(anticlimax,broadcast,"missed cue","finished preparation versus a missing cue",([a,b]) => `${cap(a)}. The one cue that missed rehearsal: “${b}”.`),
    mapping(minimal,admin,"handover","a prepared operation missing authorization",([a,b]) => `${cap(a)}. The shortest entry in the imaginary handover is also the missing one: “${b}”.`),
  ],
  allocationCheck: [mapping(minimal,admin,"mock allocation notice","a final portion allocated without its stated check",([a,b]) =>
    `Imaginary allocation notice: ${initial(a)}. The “${b}” line was left blank.`)],
  capacity: [mapping(minimal,admin,"mock occupancy notice","a new application against full occupancy",([a,b]) =>
    `Imaginary occupancy notice: ${b}. New application: ${a}.`)],
  resources: [
    mapping(minimal,culinary,"scale comparison","an oversized kitchen support crew for one goal",([a,b]) => `${cap(b)} has quite a kitchen crew for a solo role: ${a}.`),
    mapping(parody,broadcast,"mock credits","many supporting credits for a small purpose",([a,b]) => `Imagine the credits for making ${b}: supporting cast, ${a}.`),
  ],
  classification: [
    mapping(minimal,admin,"mock adjudication","a definition asked to perform the disputed function",([a]) => `“${cap(a)}.” The definition is certainly getting a workout.`),
    mapping(minimal,admin,"mock index correction","an activity indexed under a disputed classification",([a]) => `Imaginary dictionary note: “${a}.” The definition might need another round.`),
  ],
  physicalEffect: [mapping(sound,broadcast,"faux instrument","an explicitly responding object supplies percussion",([a,b]) =>
    `${cap(a)} hard enough to make ${b}. The percussion section appears to be entirely off the board.`)],
  audibleReach: [mapping(sound,broadcast,"faux transmission","an acoustic signal reaches a named reception point",([a,b]) =>
    `${cap(a)}. Imaginary reception report: still audible ${b}.`)],
  search: [
    mapping( "mech_genre_noir_mystery",broadcast,"mock evidence","part of the searched set is already with the searcher",([a,b,c]) =>
      `The search for ${a} has an unusually close lead: ${b} is already ${c}.`),
    mapping(parody,broadcast,"mock clue","one part of the missing set reveals its own location",([a,b,c]) =>
      `Case file for ${a}: at least ${b} got as far as being ${c}.`),
  ],
  opposition: [mapping("mech_peace_summit",broadcast,"split-screen","outcomes point in opposite thermal directions",([a,b]) =>
    `A split-screen weather report: ${a} while ${b}. The forecasts have taken opposite sides.`)],
  overlap: [mapping(sound,broadcast,"parallel channels","two concurrent exchanges have different subjects",([a,b]) =>
    `Two channels on the imaginary switchboard: ${a}, while ${b}.`)],
  claim: [
    mapping(minimal,admin,"mock amendment","action acts as an exception to a reported statement",([a,b,actor]) =>
      `${cap(a)}. The exception to the announcement arrives when ${lower(b).startsWith(lower(actor)+" ") ? b : actor+" "+b}.`),
    mapping(parody,broadcast,"news correction","the stated preference and action occupy headline and correction",([a,b,actor]) =>
      `Editorial correction: ${initial(a)}. Then ${lower(b).startsWith(lower(actor)+" ") ? b : actor+" "+b}.`),
  ],
  earlyExit: [mapping(anticlimax,broadcast,"viewing review","the viewing experience stops during an introductory stage",([a,b]) =>
    `A very short review of ${a}: “${b}.” Even the credits got a head start.`)],
  earlyReaction: [mapping(anticlimax,broadcast,"early audience cue","the reaction precedes the stated end of the performance",([a,b]) =>
    `${cap(a)} before ${b}. The laugh track is apparently on a slight lead.`)],
  extendedClose: [mapping(anticlimax,broadcast,"false ending","the closing signal comes well before the stated continuation ends",([a,b]) =>
    `${cap(a)}, and ${b}. The goodbye came with bonus footage.`)],
  spacing: [mapping(sound,broadcast,"cue schedule","closely spaced cues resemble a repeated opening",([a,b,c]) =>
    `${cap(a)}, ${b} ${c}. Even the opening cue gets an opening cue.`)],
  rerun: [
    mapping(parody,broadcast,"repeat billing","identical material gets a regular slot",([a,b]) => `On the imaginary schedule: ${a}, ${b}. No need to film a new episode.`),
    mapping(personify,broadcast,"faux renewal","repeated material appears to renew itself",([a,b]) => `${cap(a)}, ${b}. At this point the repeat button could introduce it from memory.`),
  ],
  empty: [mapping(minimal,admin,"mock inventory","external footprint contrasts with absence of contents",([a]) =>
    `Imaginary inventory: ${initial(a)}. The contents take up precisely none of the space.`)],
  cleanup: [mapping(personify,culinary,"understated proximity","items within reach of a resource appear at its doorstep",([a]) =>
    `${cap(a)}. The tap practically has dishes on its doorstep.`)],
  obstruction: [mapping(parody,broadcast,"faux route advisory","an item in a route would warrant a map symbol",([a]) =>
    `An imaginary route advisory for that doorway: ${initial(a)}. Look out for the footwear crossing.`)],
  packing: [
    mapping("mech_comic_escalation",broadcast,"runway preview","clothing choices resemble a collection against a short itinerary",([a,b]) =>
      `${cap(a)} ${b}? The imaginary fashion schedule has a whole collection on a very short tour.`),
    mapping(minimal,admin,"faux itinerary","luggage gets a longer program than the trip implies",([a,b]) =>
      `An imaginary itinerary ${b}: ${a}, with time for a wardrobe change between the wardrobe changes.`),
  ],
  remnant: [mapping(minimal,culinary,"scale comparison","storage allocation contrasts with a tiny remaining serving",([a,b]) =>
    `${cap(a)} goes back with ${b}: a full-sized address for a very small serving.`)],
  residue: [mapping(anticlimax,broadcast,"after shot","the result contrasts with a contemporaneous component state",([a,b]) =>
    `${cap(a)}, and ${b}. Even the before-and-after photo would need a split screen.`)],
  rehearsal: [mapping(parody,broadcast,"preview versus opening","multiple tastings are like previews before the planned serving",([a,b]) =>
    `${cap(a)} before ${b}. That’s a lot of previews for one opening.`)],
  alternativeSupport: [mapping(personify,broadcast,"stand-in fixture","a surface deputizes for a fixture",([a,b]) =>
    `${cap(a)}. An unlikely understudy for “${b}”.`)],
  persistentSignal: [mapping(anticlimax,broadcast,"outlasting the act","a signal continues across another activity",([a,b]) =>
    `${cap(a)} ${/^going to bed$/i.test(b) ? "after" : "while"} ${b}. Even the signal stayed for the encore.`)],
  ceremony: [mapping(parody,broadcast,"opening ceremony","a mundane arrival gets a ceremonial greeting",([a,b]) =>
    `${cap(b)} to ${a}. Even the opening ceremony gets a place at the table.`)],
  waitingLaundry: [mapping(anticlimax,broadcast,"intermission","laundry remains in the equipment during an explicit delay",([a,b]) =>
    `${cap(a)} and ${b}. The laundry appears to be staying for the credits.`)],
  orderMismatch: [mapping(minimal,culinary,"guest ingredient","a tiny portion plays a supporting role to its own order",([a,b]) =>
    `${cap(a)} although ${b}. The milk got a cameo in its own order.`)],
  asymmetricWait: [mapping(anticlimax,broadcast,"split-screen pacing","parallel activities have divergent pace",([a,b]) =>
    `Split screen: ${a}, while ${b}. One side has reached the exit. The other is still in wardrobe.`)],
  selfSoundtrack: [mapping(parody,broadcast,"behind-the-scenes","the work appears in its own live soundtrack",([a,b]) =>
    `${cap(a)} while ${b}. The soundtrack and the demonstration are being recorded together.`)],
  registerClash: [mapping(sound,broadcast,"financial broadcast","an unexpected sound becomes the sting in a serious programme",([a,b]) =>
    `In an imaginary financial broadcast, ${initial(a)} while ${b}. The accounts have acquired a sound effect.`)],
  decisionRuntime: [mapping(anticlimax,broadcast,"running time","one choice gets a programme-length running time",([a,duration,choice]) =>
    `${cap(a)}. Imaginary running time for ${choice}: ${duration}, before we even get to the sequel.`)],
  roleAllocation: [mapping(minimal,admin,"credit length","two names differ like full and abbreviated credits",([a,b]) =>
    `${cap(a)} and ${b}. The imaginary credits have a long edition and a pocket edition.`)],
  soundAndSilence: [mapping(sound,broadcast,"competing formats","one audible live broadcast overlaps a quiet reading format",([a,b]) =>
    `${cap(a)} while ${b}. The reading slot seems to have been scheduled opposite a live broadcast.`)],
  retention: [mapping(minimal,admin,"mock archive","counted active items and an explicit refusal of closure",([a,b]) =>
    `Imaginary archive notice: ${initial(a)}, and ${b}. The space for closing dates stays blank.`)],
  extendedExplanation: [mapping(parody,broadcast,"feature runtime","runtime is allocated to a named detail",([a,b]) =>
    `Imaginary programme listing: ${a}, with ${b} of explanation. The detail has become the feature.`)],

  navigationDetour: [mapping(minimal,admin,"mock itinerary","the route acquires a speaking part without causing the detour",([a,b]) =>
    `The route briefing had two items: arguing with ${a}, and ${b}. The detour got the field trip.`)],
  cueDeferral: [mapping(anticlimax,broadcast,"repeated postponement","all stated cues are acknowledged by deferring",([a,b]) =>
    `${cap(a)} and ${b}. Every alarm gets called onstage and sent straight back to the wings.`)],
  competingErrand: [mapping(anticlimax,broadcast,"feature and side plot","whole-store exploration takes precedence in the running order",([a,b]) =>
    `${cap(a)} when ${b}. The side plot seems to have got the whole set.`)],
  lingeringLight: [mapping(personify,broadcast,"lights out","a departed scene keeps its actual lighting",([a,b]) =>
    `${cap(a)}, ${b}. The lighting department didn't get the exit cue.`)],
  lingeringOpening: [mapping(anticlimax,broadcast,"open tabs","physical openings linger after the activity moves on",([a,b]) =>
    `${cap(a)}, ${b}. The furniture has left its tabs open.`)],
  lingeringShape: [mapping(parody,broadcast,"shape on display","the remaining fabric forms an explicit sculpture",([a,b]) =>
    `${cap(a)}, ${b}. The furniture seems to have kept a souvenir sculpture.`)],
  movingSound: [mapping(sound,broadcast,"moving soundcheck","the explicitly moving acoustic event acts as a mobile soundcheck",([a,b]) =>
    `${cap(a)} while ${b}. The soundcheck is apparently mobile.`)],
  labelSize: [mapping(minimal,culinary,"menu lettering","the prestigious label is bigger than the little portion",([a,b]) =>
    `${cap(a)} and ${b}. The imaginary menu gives more room to the name than to the ingredient.`)],
  functionalRoleChange: [
    Object.assign(mapping(functionalRoleConstructions.wp6_second_shift.mechanism, broadcast,
      "second-shift occupation", "an object takes on an explicitly stated side role", ([object, expected, actual]) =>
        `${cap(object)} has picked up a side gig ${functionAsActivity(actual)}; ${expected} remains its day job.`),
      { constructionId: "wp6_second_shift" }),
    Object.assign(mapping(functionalRoleConstructions.wp6_duty_register.mechanism, admin,
      "mock duty register", "ordinary and additional functions enter a fictional register", ([object, expected, actual]) =>
        `${cap(object)}'s job description now includes ${functionAsActivity(actual)}; its usual brief is ${expected}.`),
      { constructionId: "wp6_duty_register" }),
    Object.assign(mapping(functionalRoleConstructions.wp6_regular_slot.mechanism, broadcast,
      "imaginary program schedule", "ordinary and additional functions receive separate schedule slots", ([object, expected, actual]) =>
        `Today's bulletin: ${cap(object)} has taken up ${functionAsActivity(actual)}; ${expected} keeps its regular slot.`),
      { constructionId: "wp6_regular_slot" }),
  ],
  functionalPurposeOutcome: [Object.assign(mapping(minimal,admin,"imaginary status report","a stated purpose and linked outcome receive separate entries",([purpose,outcome]) =>
    cap(`${cleanClause(purpose)}; ${initial(cleanClause(outcome))}. The planning and outcome departments seem to have separate calendars.`)),
    { target: "the everyday process at the center of the contrast" })],
  functionalPreparationGap: [Object.assign(mapping(parody,broadcast,"pending-step bulletin","preparation is complete while an explicitly linked step remains pending",([preparation,missing]) =>
    cap(`${cleanClause(preparation)}; ${initial(cleanClause(missing))}. The setup has arrived; the follow-through is still on its way.`)),
    { target: "the uncompleted practical task" })],
  functionalRedundancy: [Object.assign(mapping("mech_unexpected_profession",broadcast,"duplicate-shift announcement","a completed function receives a second grounded action",([completed,repeated]) =>
    cap(`${cleanClause(completed)}; ${initial(cleanClause(repeated))}. Apparently that task has excellent shift coverage.`)),
    { target: "the duplicated everyday action" })],

};

function validatePlan(plan, graph, bound) {
  const { strategy, opposition, targets } = plan;
  const mechanism = mechanisms[strategy.mechanism];
  if (!mechanism?.sens.includes(bound.sensitivity) || !mechanism.fams.includes(strategy.family) || !metaphors[strategy.family]) return "resource compatibility";
  const construction = strategy.constructionId && functionalRoleConstructions[strategy.constructionId];
  if (strategy.constructionId && (!construction || construction.mechanism !== strategy.mechanism || construction.family !== strategy.family)) return "construction compatibility";
  if (!opposition.expectation || !opposition.axis || !strategy.narrative || !strategy.image) return "incomplete creative structure";
  const supportedRole = ({ id, value, evidence, mention, relation, functionalFactId }) => {
    const event = graph.events.find((candidate) => candidate.id === id);
    if (!event) return false;
    if (evidence === "functional_fact") return (graph.functionalFacts ?? []).some((fact) =>
      fact.id === functionalFactId && fact.eventId === id && (fact.realization ?? fact.value) === value);
    if (evidence === "knowledge") return (graph.knowledgeAssociations ?? []).some((edge) =>
      edge.evidence === "knowledge" && edge.mention === mention && edge.relation === relation &&
      edge.concept === value && relation === "used_for" &&
      (edge.groundedRole === "actor" ? contains(event.actorSurface, mention) : contains(event.directObject, mention)));
    return safeRole(value, event.clauseSpan);
  };
  if (!targets.every(supportedRole)) return "unverified role wording";
  return undefined;
}

export function composeCbcg(graphInput, bound, extend = false, enabledOps = operations) {
  const rejected = [], planned = [], candidates = [];
  if (bound.outcomeType !== "playful_angles" || bound.diagnostic?.explicitNonOccurrence) return { candidates, rejected, planned, stop:"eligibility" };
  const graph = factualContract(graphInput);
  if (!graph) return { candidates, rejected, planned, stop:"invalid or missing factual contract" };
  const opportunities = graphOpportunities(graph,bound,extend?enabledOps:[]);
  const knowledgeResult = knowledgeFunctionOpportunities(graph);
  opportunities.push(...knowledgeResult.opportunities);
  const functionalResult = extend ? deriveFunctionalOpportunities(graph, graph.functionalFacts ?? []) : { opportunities: [], trace: [] };
  opportunities.push(...functionalResult.opportunities);
  for (const contrast of graph.verifiedContrasts ?? []) {
    const opportunity = verifiedContrastOpportunity(graph, contrast);
    if (opportunity) opportunities.push(opportunity);
  }
  for (const opposition of opportunities) {
    for (const strategy of images[opposition.axis] ?? []) {
      const construction = strategy.constructionId ? functionalRoleConstructions[strategy.constructionId] : undefined;
      const plan = { opposition, targets:opposition.roles, strategy, construction,
        situation:graph.events.map(({id,execution}) => ({id,execution})) };
      const invalid = validatePlan(plan,graph,bound);
      if (invalid) { rejected.push({axis:opposition.axis,reason:invalid}); continue; }
      const values = plan.targets.map(({value}) => value);
      const text = strategy.realize(values);
      const meta = { axis:opposition.axis, expectation:opposition.expectation, target:strategy.target ?? opposition.target ?? "the grounded everyday situation", mechanism:strategy.mechanism,
        family:strategy.family, narrative:strategy.narrative, image:strategy.image,
        constructionId:strategy.constructionId, constructionName:construction?.name,
        analogySource:metaphors[strategy.family]?.src, analogyTarget:metaphors[strategy.family]?.tgt,
        knowledgeSupport:opposition.knowledgeSupport, situation:plan.situation, targets:plan.targets };
      planned.push({ ...meta, text });
      if (!plan.targets.every(({ value, realization }) => contains(text,value) ||
        (realization === "gerund" && contains(text,functionAsActivity(value))))) {
        rejected.push({...meta,text,reason:"lost a source role"}); continue;
      }
      // The existing checks are applied to one populated record via the
      // prior experiment's checked diagnostic hook. No dummy perspectives.
      const guard = validateReframeQuality({ playful:text },bound,true);
      if (!guard.isValid || !validateCandidateIntegrity({ playful:text },bound,true)) {
        rejected.push({...meta,text,reason:"existing candidate guard",issues:guard.issues}); continue;
      }
      candidates.push({...meta,text});
    }
  }
  // Most operators have one distinctive angle and a fallback realization.
  // Different surface frames for one opposition are not counted as diversity.
  const selected = [];
  for (const candidate of candidates.sort((left,right) => right.targets.length - left.targets.length)) {
    if (selected.some(({axis}) => axis === candidate.axis)) continue;
    selected.push(candidate);
    if (selected.length === 3) break;
  }
  return { candidates:selected, alternatives:candidates, rejected, planned,
    knowledgeReasoning: { retrieved: graph.knowledgeAssociations ?? [], consumed: knowledgeResult.trace,
      opportunities: knowledgeResult.opportunities.map(({ axis, expectation, knowledgeSupport }) => ({ axis, expectation, knowledgeSupport })) },
    functionalReasoning: { facts: graph.functionalFacts ?? [], trace: functionalResult.trace,
      opportunities: functionalResult.opportunities.map(({ axis, expectation, evidence }) => ({ axis, expectation, evidence })) },
    stop:selected.length ? undefined : opportunities.length ? "all plans rejected" : "no creative contrast" };
}
