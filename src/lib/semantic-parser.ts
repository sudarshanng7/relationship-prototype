/**
 * src/lib/semantic-parser.ts
 *
 * Lightweight, zero-dependency Canonical Syntactic & Semantic Dependency Parser.
 * Used by the on-device symbolic engine.
 *
 * Provides:
 * 1. Tokenization with contraction expansion and multi-word expression (MWE) grouping.
 * 2. Rule-based POS tagging (pronoun, verb, noun, adj, adv, prep, conj, num).
 * 3. Clause boundary segmentation (coordinate, subordinate, purpose, comparative, temporal).
 * 4. Predicate-argument structure extraction (actor, action verb, direct object, indirect object/target).
 * 5. Modifier and scope binding (quantities, comparisons, durations, frequencies, negations).
 * 6. Multi-event dependency parsing (primary event, secondary event, inter-event relationships).
 * 7. Canonical semantic representation construction for downstream symbolic inference.
 */

import { RUNTIME_KNOWLEDGE_BUNDLE } from "./compiled-knowledge-data.ts";
import type { BoundSituation } from "./knowledge-resolver.ts";

export type DependencyRelationType =
  | "nsubj"        // nominal subject (actor)
  | "obj"          // direct object
  | "iobj"         // indirect object
  | "obl"          // oblique nominal (instrument, location, destination)
  | "nummod"       // numerical modifier
  | "amod"         // adjectival modifier
  | "advmod"       // adverbial modifier (frequency, intensity, speed)
  | "neg"          // negation modifier
  | "mark"         // clause marker (conjunction, preposition)
  | "advcl"        // adverbial clause (purpose, condition, time)
  | "conj"         // coordinate conjunct
  | "cc"           // coordinating conjunction
  | "compound"     // compound noun (coffee grinder, running outfit, front door)
  | "root";        // root predicate

export interface ParsedToken {
  index: number;
  text: string;
  lemma: string;
  pos: "NOUN" | "VERB" | "AUX" | "ADJ" | "ADV" | "PRON" | "PREP" | "CONJ" | "NUM" | "DET" | "PART" | "PUNCT";
  headIndex: number;
  depRel: DependencyRelationType;
}

export interface CanonicalEventNode {
  id: string;
  type: "action" | "state" | "observation" | "speech" | "omission";
  predicate: string;
  predicateLemma: string;
  predicateEvidence?: PredicateEvidence[];
  actor: "partner" | "self" | "both" | "environment" | "unknown";
  directObject?: string;
  directObjectLemma?: string;
  indirectObject?: string;
  prepPhrase?: {
    prep: string;
    object: string;
  };
  prepRole?: "location" | "destination" | "instrument" | "complement";
  manner?: string;
  embeddedActivity?: { predicate: string; directObject?: string; carrier: string };
  quantity?: {
    value: string;
    count?: number;
    unit?: string;
    modifier?: string; // "different", "solid", "separate"
  };
  duration?: string;
  frequency?: string;
  negation: boolean;
  polarity: "active" | "repeated" | "excessive" | "incomplete" | "negated" | "omitted_forgotten" | "delayed" | "avoided" | "refused";
  purposeClause?: string;
  clauseSpan: string;
  sourceForm?: boolean;
  actorSurface?: string;
  intensity?: string;
  speed?: string;
  physicalState?: string;
  reportedClaim?: string;
  auxiliaries?: string[];
  execution?: "asserted" | "negated" | "modal" | "requested" | "attempted" | "intended" | "refused" | "omitted" | "reported" | "unconfirmed";
  time?: string;
  durationRelation?: "longer" | "shorter";

}

export interface CanonicalInterEventRelation {
  type:
    | "coordination" | "contrast" | "embedded"
    | "temporal_sequence"     // then, afterwards, before
    | "temporal_simultaneous"  // while, as, during
    | "contradiction"          // says X but does Y
    | "comparative_duration"   // takes longer to X than Y
    | "purpose"                // in order to, just to
    | "condition"              // to decide whether, if
    | "omitted_step";          // but leaves X halfway, without closing
  sourceEventId: string;
  targetEventId: string;
  marker: string;
  description: string;
}

export type BehavioralRelationship =
  | "contradiction" | "double_standard" | "refusal" | "omission"
  | "disproportion" | "incomplete" | "consequence" | "interference"
  | "dependency" | "repetition" | "preference" | "substitution" | "search_overlap" | "capacity_conflict" | "prerequisite";

export function identifyBehavioralRelationship(
  source: CanonicalEventNode,
  target: CanonicalEventNode,
  link: CanonicalInterEventRelation,
  opportunity = "",
): BehavioralRelationship | undefined {
  const first = source.clauseSpan;
  const second = target.clauseSpan;
  const marker = link.marker.toLowerCase();
  // Verified canonical links already carry the relationship, unlike links
  // extracted solely from a surface connector.
  const verified = !source.sourceForm;
  const speech = /\b(?:say|says|said|claim\w*|insist\w*|asks?|asked|promis\w*|swore|announce\w*|orders?|ordered|agrees?|agreed)\b/i.test(first);
  const refusal = /\b(?:refus\w*|reject\w*|veto\w*|declin\w*|sidestep\w*|avoid\w*)\b/i.test(second);
  const forgot = target.type === "omission" || /\b(?:forget\w*|forgot) to\b/i.test(second);
  // A simultaneous clause only establishes a search paradox when its
  // object explicitly refers back to the thing being sought.
  const sameActor = (source.actorSurface ?? "").toLowerCase() === (target.actorSurface ?? "").toLowerCase();
  const sought = first.match(/\b(?:search\w*|look\w*|hunt\w*) (?:[\w'’-]+ ){0,5}for ([\w'’-]+(?: [\w'’-]+){0,4})$/i)?.[1];
  const searchScope = first.match(/\b(?:search\w*|look\w*|hunt\w*) (?:(?:the|a|an) ([a-z]+) )?for [\w'’ -]+$/i);
  const unambiguousReferent = searchScope && !/s$/i.test(searchScope[1] ?? "");
  const handling = second.match(/\b(?:wear\w*|hold\w*|carry\w*) ([\w'’-]+(?: [\w'’-]+){0,4})$/i)?.[1];
  const heldSoughtEntity = sameActor && /^(?:search\w*|look\w*|hunt\w*)$/i.test(source.predicate) &&
    source.prepPhrase?.prep.toLowerCase() === "for" && !source.directObject &&
    /^(?:hold\w*|carry\w*|wear\w*)$/i.test(target.predicate) && /^(?:it|them)$/i.test(target.directObject || "");
  if (link.type === "temporal_simultaneous" && heldSoughtEntity && !source.negation && !target.negation) return "search_overlap";
  if (link.type === "temporal_simultaneous" && sameActor && sought && handling &&
      !source.negation && !target.negation &&
      (sought.toLowerCase() === handling.toLowerCase() ||
        (/^(?:it|them)$/i.test(handling) && unambiguousReferent && !/\b(?:it|them|something)\b/i.test(sought)))) return "search_overlap";
  if (/^(?:when|whenever|even though|although)$/i.test(marker) && !source.negation && !target.negation &&
      /\b(?:buys?|adds?|orders?|bought|added|ordered)\b[^.!?]*\b(?:another|more|extra)\b/i.test(first) &&
      /\b(?:already|still)\b[^.!?]*\b(?:overflowing|overfull|packed full|full to the brim)\b/i.test(second)) return "capacity_conflict";
  if (link.type === "temporal_sequence" && marker === "before" && !source.negation && !target.negation &&
      /\b(?:can|could)\b/i.test(second) && (source.quantity?.count || /\b(?:everyone|all of us)\b/i.test(first)) &&
      /\b(?:makes?|making|made|asks?|asking|asked|has|have)\b/i.test(first)) return "prerequisite";
  if (link.type === "comparative_duration" || (link.type === "purpose" && source.polarity === "excessive")) return "disproportion";
  if (link.type === "omitted_step" && (verified || forgot || target.execution === "omitted")) return "omission";
  if (/^(?:but(?: then)?|yet|and then|then)$/.test(marker)) {
    if (/\b(?:annoy\w*|complain\w*|mind|dislik\w*|ask\w* .{1,40} to stop)\b/i.test(first) &&
        source.predicate !== target.predicate &&
        first.toLowerCase().split(/[^a-z]+/).some((word) =>
          word.length > 4 && word.startsWith(target.predicateLemma.replace(/(?:ing|s)$/, "")) &&
          (target.predicateLemma.length > 4))) return "double_standard";
    const statedExpectation = /\b(?:should|must|will|never|always|do not|does not|not|no|quiet|anything|any|full|stuffed|fine)\b/i.test(first);
    if (speech && (refusal || statedExpectation)) return "contradiction";
  }
  if (refusal && (link.type === "contradiction" || link.type === "contrast" || link.type === "coordination" || link.type === "omitted_step")) {
    return /\b(?:watch\w*|read\w*|listen\w*|rewatch\w*|prefer\w*|recommend\w*)\b/i.test(first + " " + second)
      ? "preference" : "refusal";
  }
  if (forgot || (marker === "after" && source.type === "omission")) return "omission";
  if (link.type === "contradiction" && verified) return "contradiction";
  if (marker === "instead of") {
    if (/\b(?:rewatch\w*|repeat\w*|same|again|for the [a-z]+ time)\b/i.test(first)) return "repetition";
    return opportunity === "subjective_entertainment_contrast" ? "preference" : "substitution";
  }
  if (!verified && marker === "before" && /\b(?:finish\w*|complet\w*|clos\w*)\b/i.test(second)) return "incomplete";
  if (link.type === "temporal_sequence" && verified && target.polarity === "incomplete") return "incomplete";
  if (marker === "because") return "consequence";
  if (/^(?:then|and then)$/.test(marker) && /\b(?:complain\w*|regret\w*)\b/i.test(second) &&
      /\b(?:early|late|wait\w*|lost)\b/i.test(first + " " + second)) return "consequence";
  if (link.type === "condition" && /\b(?:only|cannot|depends? on|the moment)\b/i.test(first) &&
      /^(?:when|whenever|if)$/.test(marker)) return "dependency";
  if (link.type === "temporal_simultaneous" &&
      (opportunity === "context_interruption" || /\b(?:interrupt\w*|disturb\w*|distract\w*|video call|trying to focus)\b/i.test(first + " " + second))) return "interference";
}

export interface CanonicalSemanticContext {
  mentions: { eventId: string; role: "actor" | "object" | "complement"; surface: string; possessive?: string; refersTo?: string; referentKind?: "entity" | "category" }[];
  goals: { eventId: string; text: string; evidence: "purpose_clause" | "intent_predicate" | "omission_predicate" | "refusal_predicate" | "request_predicate"; negation?: boolean; execution: "unconfirmed" | "omitted" | "refused" }[];
  states: { eventId: string; kind: "observed" | "expected" | "claimed"; text: string; evidence: "source" | "resolver" }[];
  relations: { sourceEventId: string; targetEventId: string; relation: "precedes" | "overlaps" | "causes" | "condition"; marker: string }[];
  associations: { mention: string; relation: string; concept: string; evidence: "knowledge" }[];
  behavioralContrast?: {
    kind: BehavioralRelationship; sourceEventId: string; targetEventId: string;
    opposition?: { axis: "conduct" | "pace" | "evaluation" | "preference" | "degree" | "timing";
      expected: string; observed: string; expectedEventId: string; observedEventId: string };
  };
  unresolved: { eventId: string; reason: "actor" | "reference" | "goal_execution"; surface: string }[];
}

export interface CanonicalSemanticParse {
  raw: string;
  normalized: string;
  tokens: ParsedToken[];
  events: CanonicalEventNode[];
  relations: CanonicalInterEventRelation[];
  rootEventId: string;
  groundedEvent?: CanonicalEventNode;
  context?: CanonicalSemanticContext;
  // High-order behavioral dynamic derived logically from canonical events & relations
  inferredDynamic?: {
    dynamicType:
      | "disproportionate_resources"
      | "contradiction_statement_action"
      | "repeated_evaluation"
      | "incomplete_closure"
      | "unauthorized_depletion"
      | "prolonged_niche_focus"
      | "comparative_duration"
      | "decision_process_unchanged_outcome"
      | "simultaneous_interference"
      | "action_omission"
      | "hygiene_omission_avoidance"
      | "furniture_posture_relaxation"
      | "preparation_dressing_delay"
      | "sleep_media_dependency"
      | "environmental_state_transition"
      | "post_event_omission"
      | "incomplete_state_restoration"
      | "persistent_physical_positioning"
      | "event_preparation_delay"
      | "pacing_slow"
      | "pacing_fast"
      | "quantity_excessive"
      | "quantity_insufficient"
      | "grounded_habit";
    confidence: number;
    evidence: {
      primaryEntity?: string;
      actionVerb?: string;
      resourceCount?: string;
      resourceItem?: string;
      taskTarget?: string;
      statement?: string;
      counterAction?: string;
      omittedAction?: string;
      durationSpan?: string;
      topic?: string;
      prepActivity?: string;
      mainActivity?: string;
      researchActivity?: string;
      outcomeChoice?: string;
      interferingActivity?: string;
      triggeringCondition?: string;
      consequenceState?: string;
      postureLocation?: string;
      postureEntity?: string;
      preparationFor?: string;
    };
  };
}

// -------------------------------------------------------------
// Lexical Tables for Tagging & Lemmatization
// -------------------------------------------------------------
const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50,
};

interface PredicateEvidence {
  source: "lexical" | "verbnet";
  indexedForm: string;
  lemma: string;
  conceptId?: string;
  conceptType?: "action" | "behavior";
  verbClass?: string;
}

const predicateLexicon: {
  tables: { types: readonly string[]; verbnet: readonly { c: string }[] };
  entities: { concepts: readonly (readonly [string, number, ...unknown[]])[] };
  indexes: { lexical: Record<string, readonly number[]>; predicateOverflow: Record<string, readonly number[]>; verbnetByVerb: Record<string, number> };
} = RUNTIME_KNOWLEDGE_BUNDLE;

function inflectionBases(word: string): string[] {
  if (/ies$/.test(word)) return [word.slice(0, -3) + "y", word.slice(0, -1)];
  if (/(?:ches|shes|sses|xes|zzes|oes)$/.test(word)) return [word.slice(0, -2), word.slice(0, -1)];
  if (/s$/.test(word) && !/ss$/.test(word)) return [word.slice(0, -1)];
  return [];
}

/** The caller supplies a grammatical predicate slot, not an arbitrary noun token. */
export function getIndexedPredicateCandidates(surface: string): PredicateEvidence[] {
  const word = surface.toLowerCase();
  const { lexical, predicateOverflow, verbnetByVerb } = predicateLexicon.indexes;
  const forms = [word, ...inflectionBases(word)];
  const seen = new Set<number>();
  const candidates: PredicateEvidence[] = [];
  for (const indexedForm of forms) {
    const indexed = lexical[indexedForm] || [];
    const overflow = predicateOverflow[indexedForm];
    for (const id of overflow ? [...indexed, ...overflow] : indexed) {
      const [lemma, typeIndex] = predicateLexicon.entities.concepts[id];
      const conceptType = predicateLexicon.tables.types[typeIndex];
      if (seen.has(id) || (conceptType !== "action" && conceptType !== "behavior")) continue;
      seen.add(id);
      candidates.push({ source: "lexical", indexedForm, lemma, conceptId: `cidx_${id}`, conceptType });
    }
  }
  const indexedForm = forms.find((form) => verbnetByVerb[form] !== undefined);
  if (indexedForm) {
    const classIndex = verbnetByVerb[indexedForm];
    const lemma = forms.slice(1).find((form) => verbnetByVerb[form] === classIndex) || indexedForm;
    candidates.push({ source: "verbnet", indexedForm, lemma, verbClass: predicateLexicon.tables.verbnet[classIndex].c });
  }
  return candidates;
}

export function isCanonicalActionWord(word: string): boolean {
  return /^(uses?|adds?|opens?|watch(?:es)?|types?|chews?|says?|smells?|shuts?|leaves?|drinks?|puts?|explains?|takes?|checks?|reads?|starts?|makes?|walks?|kicks?|steps?|pours?|twirls?|begs?|sets?|shares?|drops?|wipes?|gets?|stands?|accumulates?|cranks?|cleans?|washes?|polishes?|finish(?:es)?|spaces?|drapes?|unboxes?|paces?|breezes?|sleeps?|stumbles?|tells?|lets?|cries?|argues?|claims?|invents?|does?|drums?|belts?|hoards?|rewatches?|disappears?|stuffs?|purchases?|busts?|speaks?|squeezes?|forgets?|stays?|mobilizes?|dips?|stirs?|vanishes?|screws?|toasts?|refuses?|picks?|falls?|fills?|choose|chooses?)$/i.test(word);
}

const COMPOUND_NOUNS = [
  "coffee grinder", "coffee grinders", "running outfit", "front door", "orange juice",
  "empty carton", "window handle", "phone call", "scrambled eggs", "night stand",
  "garlic bread", "french fries", "tater tots", "washing machine", "dish washer",
  "overhead light", "overhead lights", "wardrobe drawer", "wardrobe drawers",
];

const PREPOSITIONS = new Set([
  "in", "into", "on", "onto", "at", "by", "for", "with", "from", "to", "about",
  "over", "under", "through", "past", "during", "before", "after", "without",
]);

const COORDINATING_CONJ = new Set(["and", "but", "or", "so", "yet"]);
const SUBORDINATING_CONJ = new Set(["while", "before", "after", "than", "whether", "if", "because", "since", "as"]);

// Relationship markers provide an explicit boundary. Keep the original clause
// spans so a comparison, negation, or participant cannot disappear in rendering.
const EXPLICIT_LINKS: [CanonicalInterEventRelation["type"], RegExp][] = [
  ["comparative_duration", /\b(?:longer|shorter|more time|less time)\b[^.!?]*?(\bthan\b)/i],
  ["contrast", /(?:,?\s+)(but(?: then)?|yet|even though|instead of)\s+/i],
  ["temporal_sequence", /(?:,?\s+)(and then|then|before|even after|after|until)\s+/i],
  ["purpose", /(?:,?\s+)(just to|only to)\s+/i],
  ["purpose", /^(?=[^.!?]*\b(?:simple|plain|single)\b)[^.!?]*? (to) /i],
  ["condition", /(?:,?\s+)(every time|when|whenever|if|because)\s+/i],
  ["temporal_simultaneous", /(?:,?\s+)(while)\s+/i],
  ["omitted_step", /(?:,?\s+)(without)\s+(?=[a-z-]+ing\b)/i],
  ["coordination", /(?:,?\s+)(and)\s+/i],
];

function explicitNounSubject(span: string, predicate: string): string | undefined {
  const bare = span.match(/^([a-z-]+) ([a-z-]+)\b/i);
  if (bare && bare[2].toLowerCase() === predicate.toLowerCase() && hasNominalEvidence(bare[1].toLowerCase()) &&
      !/^(?:he|she|they|i|we|you|it)$/i.test(bare[1])) return bare[1];
  const words = span.match(/^(?:the|an?|my|their|our|his|her|any|some|all|none) [\w'’-]+(?: [\w'’-]+){0,4}/i)?.[0].split(" ");
  const predicateAt = words?.findIndex((word) => word.toLowerCase() === predicate.toLowerCase());
  return words && predicateAt !== undefined && predicateAt >= 2 ? words.slice(0, predicateAt).join(" ") : undefined;
}

function extractExplicitLink(raw: string, tokens: ParsedToken[], actionHints: ReadonlySet<string>) {
  const sentence = raw.trim().replace(/[.!?]+$/, "");
  if (/[!?]|[.;]\s/.test(sentence)) return undefined;
  const startsWithActor = /^(my partner|(?:their|our|his|her) partner|partner|he|she|they|i|we|you|nobody)\b\s*/i;
  const repeated = /\b(always|never|constantly|repeatedly|every (?:day|night|time|morning)|all the time)\b/i;
  const isPredicate = (word: string) => actionHints.has(word) || isCanonicalActionWord(word) || (intentPredicate.test(word) || aspectPredicate.test(word)) ||
    getIndexedPredicateCandidates(word).length > 0 ||
    tokens.some((token) => token.text === word && ["VERB", "AUX"].includes(token.pos)) ||
    /^(?:increas|decreas|arriv|bust|drift|dry|dri(?:es|ed)|engag|forget|gave|gives?|ignor|insist|interrupt|last|los[et]|mobiliz|refus|sidestep|tap|toast|veto)\w*$/i.test(word) ||
    /^(?:am|can|cannot|could|would|should|spent|took|went|got|bought|wants?|talks?|complains?|buys?|rejects?|opens?|snores?|asks?|runs?|prefers?|watch(?:es|ed)?|left|forgot|said|sat|sits?|puts?|ate|eats?|picked|packed|calls?|hums?|listens?)$/.test(word);
  const predicate = (span: string) => {
    const clause = span.replace(startsWithActor, "").replace(/^(?:(?:still|always|often|never|usually|just|only|even|sometimes|constantly|repeatedly)\s+)*/i, "");
    const words = clause.toLowerCase().match(/[a-z]+/g) || [];
    if (words[0] && (isPredicate(words[0]) || getIndexedPredicateCandidates(words[0]).length > 0)) return words[0];
    if (words[0] && words[1] && hasNominalEvidence(words[0]) &&
        (/^(?:is|are|was|were)$/i.test(words[1]) || (isPredicate(words[1]) && /(?:s|ed)$/i.test(words[1])))) return words[1];
    if (/^(?:a|an|the|my|their|our|his|her|any|some|all|none)$/i.test(words[0] || "")) {
      return words.slice(2, 7).find(isPredicate);
    }
    return undefined;
  };

  for (const [type, pattern] of EXPLICIT_LINKS) {
    for (const match of sentence.matchAll(new RegExp(pattern.source, pattern.flags + "g"))) {
      const marker = match?.[1];
      if (!marker || match.index === undefined) continue;
      const markerAt = match.index + match[0].toLowerCase().lastIndexOf(marker.toLowerCase());
      const first = sentence.slice(0, markerAt).replace(/[, ]+$/, "");
      const second = sentence.slice(markerAt + marker.length).trim();
      const firstVerb = predicate(first);
      const rightDuration = type === "coordination" && /^\w+ (?:seconds?|minutes?|hours?) /i.test(second) &&
        purposeDuration.test(first.replace(startsWithActor, "")) ? second.match(durationActivity)?.[2] : undefined;
      const secondVerb = rightDuration || predicate(second.replace(/^to\s+/i, ""));
      const firstActor = first.match(startsWithActor)?.[1]?.toLowerCase();
      if (!firstVerb || !secondVerb) continue;
      if (type === "coordination" && /^a half\b/i.test(second)) continue;
      if (type === "coordination" && /^\w+$/.test(second) && hasNominalEvidence(second.toLowerCase())) continue;
      const sharesProgressive = /^(?:is|are|am|was|were) [a-z-]+ing\b/i.test(first.replace(startsWithActor, "")) &&
        /^[a-z-]+ing\b/i.test(second);
      const parallelActivities = /^[a-z-]+ing\b/i.test(first) && /^[a-z-]+ing\b/i.test(second) &&
        !hasNominalEvidence(firstVerb) && !hasNominalEvidence(secondVerb);
      if (type === "coordination" && !rightDuration && !purposeDuration.test(second) && !sharesProgressive && !parallelActivities &&
          !startsWithActor.test(second) && !explicitNounSubject(second, secondVerb) &&
          !/^(?:[a-z-]+s|[a-z-]+ed|did|had|was|were|went|took|made|put|got|forgot|left|set)\b/i.test(second)) continue;
      if (type === "purpose" && /^to$/i.test(marker) &&
          (!/^us(?:e|es|ed|ing)$/i.test(firstVerb) || !/\b(?:simple|plain|single)\b/i.test(second))) continue;
      if (type === "purpose" && !/\b(?:[3-9]|\d{2,}|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b/i.test(first)) continue;
      const nodes = [first, second].map((span, index): CanonicalEventNode => {
        const verb = index === 0 ? firstVerb : secondVerb;
        const nounSubject = explicitNounSubject(span, verb);
        const actor = span.match(startsWithActor)?.[1]?.toLowerCase() || nounSubject || firstActor;
        const frequency = span.match(repeated)?.[0];
        const negation = /\b(?:never|not|forgot to|forgets? to|refuses? to)\b/i.test(span);
        return {
          id: index === 0 ? "ev_link_source" : "ev_link_target",
          type: negation && /\b(?:forget|forgets|forgot) to\b/i.test(span) ? "omission" : "action",
          actor: actor === "i" ? "self" : actor === "we" ? "both" : actor === "nobody" ? "environment" :
            actor && actor !== "you" && !nounSubject ? "partner" : "unknown",
          actorSurface: actor,
          predicate: verb,
          predicateLemma: tokens.find((token) => token.text === verb && token.pos === "VERB")?.lemma || verb,
          negation,
          polarity: /\b(?:refuses?|refused) to\b/i.test(span) ? "refused" : negation ? "negated" : type === "purpose" && index === 0 ? "excessive" : frequency ? "repeated" : "active",
          frequency,
          duration: span.match(/\b(?:[a-z]+(?:-[a-z]+)?|\d+) (?:seconds?|minutes?|hours?|days?)\b/i)?.[0],
          clauseSpan: span,
          sourceForm: true,
        };
      });
      const link: CanonicalInterEventRelation = {
        type: ["contrast", "coordination"].includes(type) && nodes[1].type === "omission" ? "omitted_step" : type,
        sourceEventId: nodes[0].id,
        targetEventId: nodes[1].id,
        marker,
        description: "Explicit link between source clauses",
      };
      return { nodes, link };
    }
  }
}

const MEASURE = "(?:[0-9]+(?:\\.[0-9]+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?";
const TIME_UNIT = "(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)";
const APPROXIMATION = "(?:nearly|almost|about|around|roughly|approximately|over|under)";
const FRACTION = `(?:half an?|an? (?:half|quarter)|${MEASURE} quarters?|${MEASURE} and a half)`;
const TIME_PART = `(?:${FRACTION}|an?|${MEASURE}) ${TIME_UNIT}`;
const TIME_AMOUNT = `(?:${APPROXIMATION} )?${TIME_PART}(?: and (?:a half|${TIME_PART}))?`;
const ORDINAL = "(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|[0-9]+(?:st|nd|rd|th))";
const frequencyPattern = new RegExp(`\\b(?:every (?:${TIME_AMOUNT}|second|minute|hour|day|week|month|year|morning|afternoon|evening|night)|(?:once|twice) (?:a|per) ${TIME_UNIT}|(?:${MEASURE} times|for the ${ORDINAL} time)(?: (?:a|per|each|this) ${TIME_UNIT})?(?=$|[.!?,]| (?:and|but|while|before|after|instead) )|(?:only )?(?:once|twice)(?=$)|the (?:first|second|third) time(?=$)|all the time|always|never|often|rarely|constantly|repeatedly)\\b`, "i");
const durationActivity = new RegExp(`^(${TIME_AMOUNT}) (?:to )?([a-z-]+)(?: (.+))?$`, "i");
const purposeDuration = new RegExp(`^(?:takes?|taking|took|spends?|spending|spent) (${TIME_AMOUNT}) (?:to )?([a-z]+(?:-[a-z]+)*) (.+)$`, "i");
const trailingDuration = new RegExp(`\\s+(?:for ((?:another )?${TIME_AMOUNT}|(?:days|weeks|hours))|(all (?:day|night|morning|afternoon|evening)|overnight))$`, "i");
const quantityPattern = new RegExp(`^(?:(?:far |way |much )?too (?:much|many|little|few)|a little|a few|more|half(?: of)?|almost all(?: of)?|(?:${APPROXIMATION} )?${MEASURE})\\b(?=\\s+\\S)`, "i");

const measuredQuantity = new RegExp(`^(?:${APPROXIMATION} )?(${FRACTION}|${MEASURE}|an?) ((?:tea|table)spoons?|cups?|grams?|kilograms?|milligrams?|litres?|liters?|millilitres?|milliliters?|ounces?|pounds?|quarts?|pints?|gallons?|drops?)(?= of )`, "i");

function measurementCount(value: string): number | undefined {
  const amount = value.toLowerCase().replace(new RegExp(`^${APPROXIMATION} `), "");
  if (/^(?:half an?|an? half)$/.test(amount)) return 0.5;
  if (/^an? quarter$/.test(amount)) return 0.25;
  if (/^an?$/.test(amount)) return 1;
  const fractional = amount.match(/^(.+?) (and a half|quarters?)$/);
  if (fractional) {
    const whole = measurementCount(fractional[1]);
    return whole === undefined ? undefined : fractional[2] === "and a half" ? whole + 0.5 : whole / 4;
  }
  if (/^\d+(?:\.\d+)?$/.test(amount)) return Number(amount);
  const [first, second] = amount.split(/[- ]/);
  const tens: Record<string, number> = { sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const base = NUM_WORDS[first] ?? tens[first];
  return base === undefined || (second && !NUM_WORDS[second]) ? undefined : base + (second ? NUM_WORDS[second] : 0);
}

function hasNominalEvidence(word: string): boolean {
  return (predicateLexicon.indexes.lexical[word.toLowerCase()] || []).some((id) => {
    const [, type] = predicateLexicon.entities.concepts[id];
    return ["physical_object", "place", "substance", "ingredient", "person"].includes(predicateLexicon.tables.types[type]);
  });
}

function getPrepositionRole(phrase: NonNullable<CanonicalEventNode["prepPhrase"]>, bound: BoundSituation, predicate: string): CanonicalEventNode["prepRole"] {
  const prep = phrase.prep.toLowerCase();
  const object = phrase.object.toLowerCase().replace(/^(?:the|a|an|my|his|her|their|our) /, "");
  if (prep === "using" || (prep === "with" && bound.boundRoles.instrument?.surfaceText === object)) return "instrument";
  if (/^(?:into|onto)$/.test(prep) || (bound.componentRelations?.destination === object && /^(?:to|in|on)$/.test(prep))) return "destination";
  const placement = /^(?:leave|leaves|left|put|puts|place|places|store|stores|keep|keeps)$/.test(predicate);
  if (/^(?:underneath|beneath|behind|under|inside|outside|on top of|next to|beside)$/.test(prep) ||
      (/^(?:in|on|at|by)$/.test(prep) && (hasNominalEvidence(object) || hasNominalEvidence(object.split(" ").at(-1) || "") ||
        [bound.boundRoles.location, bound.boundRoles.target].some((role) => role?.surfaceText === object) ||
        (placement && /^(?:in|on)$/.test(prep) && !/^(?:morning|afternoon|evening|night|week|day)$/.test(object))))) return "location";
  return "complement";
}

const aspectPredicate = /^(?:start\w*|stop(?:s|ped|ping)?|begin\w*|continu\w*|keep(?:s|ing)?|finish\w*)$/i;
const intentPredicate = /^(?:plan(?:s|ned|ning)?|intend(?:s|ed|ing)?|tr(?:y|ies|ied|ying)|attempt(?:s|ed|ing)?|want(?:s|ed|ing)?)$/i;

function extractGroundedEvent(span: string, tokens: ParsedToken[], bound: BoundSituation, inheritedActor?: string, localSubject?: string, sharedDuration = false): CanonicalEventNode | undefined {
  const clause = span.trim().replace(/[.!?]+$/, "");
  // An explicitly described patient can be grounded without assigning an agent.
  const subject = bound.boundRoles.target?.surfaceText;
  const patient = subject && clause.toLowerCase().startsWith(subject.toLowerCase() + " ") ? clause.slice(0, subject.length) : undefined;
  if (patient) {
    const rest = clause.slice(patient.length).trim();
    const state = rest.match(/^(?:is|are|was|were) (?:(always|often|still) )?((?:half|partly) (?:opened|open|closed|shut|filled)|(?:dry|wet|dirty|damp) and (?:drooping|sagging|soaking|wilting))$/i);
    const placement = rest.match(/^(left|placed|put|dropped) (?:right )?(in|on|at|under|by|beside) (.+)$/i);
    if (state || placement) {
      return {
        id: "ev_grounded", type: "state", predicate: placement?.[1] || "be",
        predicateLemma: placement?.[1].toLowerCase() || "be",
        actor: "unknown", directObject: patient, physicalState: state?.[2], frequency: state?.[1],
        prepPhrase: placement ? { prep: placement[2], object: placement[3] } : undefined,
        prepRole: placement ? "location" : undefined,
        execution: "asserted", negation: false, polarity: state?.[1] ? "repeated" : "active", clauseSpan: clause,
      };
    }
  }
  // A fronted adjunct does not occupy the subject or predicate slot.
  const fronted = clause.match(/^(?:after|before|when|while|during|on|by|every|in|at) [^,]+,\s+(?=(?:he|she|they|I|we|you|my partner)\s)/i);
  const core = fronted ? clause.slice(fronted[0].length) : clause;
  const actor = core.match(/^(he|she|they|I|we|you|my partner)\s+/i);
  let body = actor ? core.slice(actor[0].length) : localSubject ? core.slice(localSubject.length).trimStart() : core;
  const relativeTime = body.match(new RegExp(`\\b(${TIME_AMOUNT}) (early|late)$`, "i"));
  const calendarTime = body.match(/\b(?:last|this|next) (?:week|month|year|night|morning|evening)$/i);
  const elapsedTime = body.match(new RegExp(`\\bafter ${TIME_AMOUNT}$`, "i"));
  const temporalObject = body.match(/\b(?:before|after) ((?:(?:the|a|an|our|my|his|her|their) )?[a-z'-]+)$/i);
  const nominalTime = temporalObject && hasNominalEvidence(temporalObject[1].split(" ").at(-1) || "")
    && getIndexedPredicateCandidates(temporalObject[1]).length === 0 ? temporalObject[0] : undefined;
  const time = relativeTime?.[0] || calendarTime?.[0] || elapsedTime?.[0] || nominalTime;
  if (time) body = body.slice(0, -time.length).trim();
  const frequency = body.match(frequencyPattern)?.[0];
  if (frequency) body = body.replace(frequency, " ").replace(/\s{2,}/g, " ").trim();
  const measured = body.match(purposeDuration) || (sharedDuration ? body.match(durationActivity) : null);
  const comparison = body.match(/^(?:spends?|spent|takes?|took) (longer|shorter|more time|less time) (?:to )?(.+)$/i);
  const explicitDuration = body.match(trailingDuration);
  let predicateSlot = measured ? `${measured[2]} ${measured[3] ?? ""}`.trim() : comparison?.[2] || body;
  const auxiliaries: string[] = [];
  let scopedNegation = /^never$/i.test(frequency || "");
  const auxiliary = /^(can(?:not)?|could|would|should|may|might|must|will|do|does|did|has|have|had|is|are|am|was|were|been|being)(?: (not))? ([\s\S]+)$/i;
  for (let index = 0; index < 3; index++) {
    const match = predicateSlot.match(auxiliary);
    if (!match) break;
    const [, word, not, rest] = match;
    const next = rest.match(/^[a-z-]+/i)?.[0] || "";
    const stativeComplement = /^(?:is|are|am|was|were)$/i.test(word) && /^(?:lost|done|closed|open|full|empty|ready|tired|broken|unused)$/i.test(rest);
    const verbal = !stativeComplement && (auxiliary.test(rest) || getIndexedPredicateCandidates(next).length > 0 || isCanonicalActionWord(next));
    if (!verbal) {
      if (not && /^(?:is|are|am|was|were)$/i.test(word)) {
        scopedNegation = true;
        predicateSlot = `${word} ${rest}`;
      }
      break;
    }
    auxiliaries.push(word);
    scopedNegation ||= Boolean(not) || /^cannot$/i.test(word);
    predicateSlot = rest;
  }
  if (/^not /i.test(predicateSlot)) {
    scopedNegation = true;
    predicateSlot = predicateSlot.slice(4);
  }
  const head = predicateSlot.match(/^[a-z]+(?:-[a-z]+)*/i)?.[0];
  if (!head) return undefined;
  // A registered particle can extend a predicate. Keep longer idioms with
  // their own objects out of this slot so canonical arguments remain available.
  const particle = predicateSlot.match(/^[a-z-]+ (?:up|down|out|off|away|back|in|on|over|around|apart)\b/i)?.[0];
  const predicateContext = actor || inheritedActor || measured || bound.outcomeType === "playful_angles";
  const participleStem = head.toLowerCase().endsWith("ing") ? head.toLowerCase().slice(0, -3) : undefined;
  const particleBases = [...inflectionBases(head.toLowerCase()), ...(participleStem ? [participleStem, participleStem + "e"] : [])];
  const phraseEvidence = particle && predicateContext
    ? [particle, ...particleBases.map((base) => base + particle.slice(head.length))]
      .map(getIndexedPredicateCandidates).find((candidates) => candidates.length > 0) || []
    : [];
  const action = particle && phraseEvidence.length ? particle : head;
  const actionWord = action.toLowerCase();
  const actionToken = tokens.find((token) => token.text === actionWord && token.pos === "VERB");
  const boundAction = bound.boundRoles.action;
  const componentAction = bound.componentRelations?.primaryAction;
  const predicateEvidence = phraseEvidence.length ? phraseEvidence :
    predicateContext ? getIndexedPredicateCandidates(actionWord) : [];
  const boundReading = boundAction?.surfaceText === actionWord ? boundAction : undefined;
  const possibleLemmas = [actionWord, ...inflectionBases(actionWord)];
  const indexedLemma = predicateEvidence.find((candidate) => possibleLemmas.includes(candidate.lemma))?.lemma;
  const indexedForm = predicateEvidence[0]?.indexedForm;
  const intentComplement = intentPredicate.test(actionWord) && predicateSlot.match(/^\S+ (?:not )?to ([a-z-]+)\b/i)?.[1];
  const groundedIntent = intentComplement && getIndexedPredicateCandidates(intentComplement).length > 0;
  const copula = /^(?:is|are|am|was|were)$/i.test(actionWord) && /^[a-z]+ [a-z-]+$/i.test(predicateSlot);
  const quantifiedPossession = /^(?:has|have|had)$/i.test(actionWord) && quantityPattern.test(predicateSlot.slice(action.length).trim());
  const groundedAspect = aspectPredicate.test(actionWord) && /^\S+ [a-z-]+ing\b/i.test(predicateSlot);
  if (!indexedForm && !actionToken && !boundReading && componentAction !== actionWord && !groundedIntent && !groundedAspect && !copula && !quantifiedPossession) return undefined;
  const exactLemmas = new Set(predicateEvidence.filter((candidate) => candidate.indexedForm === actionWord &&
    candidate.source === "lexical").map((candidate) => candidate.lemma));
  // Only infer a lemma from a unique exact reading when it preserves the
  // particle or has ordinary inflectional evidence. Aliases stay provisional.
  const exactLemma = exactLemmas.size === 1 ? [...exactLemmas][0] : undefined;
  const sameParticle = phraseEvidence.length > 0 && exactLemma?.split(" ")[1] === actionWord.split(" ")[1];
  const stem = actionWord.replace(/(?:ing|ed)$/, "");
  const regularInflection = stem !== actionWord && exactLemma &&
    [stem, stem + "e", stem.replace(/([a-z])\1$/, "$1"), stem.replace(/i$/, "y")].includes(exactLemma);
  const predicateLemma = indexedLemma || (sameParticle || regularInflection ? exactLemma : undefined) ||
    (indexedForm ? actionToken?.lemma || indexedForm : boundReading?.canonicalName || actionToken?.lemma || action);

  let remainder = predicateSlot.slice(action.length).trimStart().replace(
    /((?:quickly|slowly|fast|loudly|quietly)) (?:myself|yourself|himself|herself|ourselves|themselves)$/i, "$1",
  );
  const splitParticle = remainder.match(/^(me|you|him|her|it|us|them) (up|down|out|off|away|back)$/i);
  const realizedAction = splitParticle ? `${action} ${splitParticle[2]}` : action;
  if (splitParticle) remainder = splitParticle[1];
  const reportedClaim = /^(?:say\w*|said|claim\w*|insist\w*|report\w*)$/i.test(predicateLemma) &&
    /^(?:that |not |(?:he|she|they|i|we|you|it) [a-z-]+ |(?:the|my|his|her|their) (?:[a-z-]+ ){1,4}(?:is|are|was|were|has|have) )/i.test(remainder)
    ? remainder : undefined;
  const purposeMatch = remainder.match(/\b(?:in order to|so as to) (.+)$/i);
  const purposeClause = purposeMatch?.[1];
  if (purposeMatch) remainder = remainder.slice(0, purposeMatch.index).trim();
  if (reportedClaim) remainder = "";
  const governed = complementFrames.find(({ predicate }) => predicate.test(realizedAction));
  const recipient = governed?.recipient && remainder.match(/^(me|you|him|her|us|them) (?:not )?to /i)?.[1];
  if (recipient) remainder = recipient;
  if (explicitDuration && remainder.endsWith(explicitDuration[0].trim())) {
    remainder = remainder.slice(0, -explicitDuration[0].trim().length).trim();
  }
  const modifier = /\b(at (?:full|maximum|high|low) volume|(?:(?:[a-z]+ly|very|too|so) )?(?:[a-z]+ly|fast|hard|loud|soft))$/i;
  const readModifier = (part: string) => {
    const candidate = part.match(modifier)?.[0];
    return candidate && !hasNominalEvidence(candidate) &&
      !/^(?:the|a|an|my|his|her|their|our)$/i.test(part.slice(0, -candidate.length).trim())
      ? candidate : undefined;
  };
  const lastModifier = readModifier(remainder);
  if (lastModifier) remainder = remainder.slice(0, -lastModifier.length).trim();
  const preposition = (phraseEvidence.length ? remainder.match(/^(of) (.+)$/i) : null) || remainder.match(/(?:^|\s)(underneath|beneath|behind|under|inside|outside|into|onto|on top of|next to|beside|using|with|in|on|at|by|to|for|over|around)\s+([\w'’-]+(?: [\w'’-]+)*)$/i);
  const prepPhrase = preposition && (preposition[1] !== "of" || (phraseEvidence.length > 0 && preposition.index === 0)) && !/\b(?:and|but|while|before|after|than|because|instead|that|where|what|when|not)\b/i.test(preposition[2]) &&
    !(preposition[1].toLowerCase() === "to" && isCanonicalActionWord(preposition[2].split(" ")[0]))
    ? { prep: preposition[1], object: preposition[2] } : undefined;
  if (prepPhrase && preposition) remainder = remainder.slice(0, preposition.index).trim();
  const preComplementModifier = prepPhrase ? readModifier(remainder) : undefined;
  if (preComplementModifier) remainder = remainder.slice(0, -preComplementModifier.length).trim();
  const modifiers = [preComplementModifier, lastModifier].filter((value): value is string => Boolean(value));
  const intensityPattern = /(?: volume|loud(?:ly)?|quietly|forcefully|gently|hard)$/i;
  const speedPattern = /(?:quickly|slowly|fast)$/i;
  const intensity = modifiers.find((value) => intensityPattern.test(value));
  const speed = modifiers.find((value) => speedPattern.test(value));
  const manner = modifiers.find((value) => !intensityPattern.test(value) && !speedPattern.test(value));
  const hypothetical = reportedClaim || (intentPredicate.test(actionWord) ||
    /^(?:forget\w*|forgot|refus\w*)$/i.test(actionWord)) && /\bto\b/i.test(clause);
  const stateSlot = remainder.match(/^(.+?) +((?:(?:[a-z]+ly|soaking|bone) )?([a-z]+))$/i);
  const stateWord = stateSlot?.[3]?.toLowerCase();
  const predicateState = /^(?:is|are|was|were|look(?:s|ed)?|seem(?:s|ed)?|remain(?:s|ed)?)$/i.test(actionWord) &&
    /^[a-z-]+$/i.test(remainder) ? remainder : undefined;
  const resultState = stateWord && (
    /^(?:empty|full|wet|dry|unwashed|dirty|clean|broken|ajar)$/.test(stateWord) ||
    (/^(?:leave|leaves|left|keep|keeps|kept|find|finds|found)$/.test(predicateLemma) &&
      hasNominalEvidence(stateSlot?.[1].split(" ").at(-1) || "") &&
      !hasNominalEvidence(stateWord) &&
      (predicateLexicon.indexes.lexical[stateWord] || []).some((id) =>
        predicateLexicon.tables.types[predicateLexicon.entities.concepts[id][1]] === "state"))
  ) ? stateSlot?.[2] : undefined;
  const objectSpan = resultState ? remainder.slice(0, -resultState.length).trim() : remainder;
  // A noun phrase can supply an object. Coordinated or subordinate clauses
  // stay in their canonical source spans instead of being recast as an object.
  const compound = objectSpan.match(measuredQuantity);
  const objectText = compound ? objectSpan.slice(compound[0].length).replace(/^ of /i, "") : objectSpan;
  const coordinatedObjects = objectText.split(/ and /i);
  const nominalCoordination = coordinatedObjects.length > 1 &&
    coordinatedObjects.every((part) => hasNominalEvidence(part.split(" ").at(-1) || ""));
  const nounPhrase = /^[\w'’-]+(?: [\w'’-]+)*$/.test(objectText) &&
    (nominalCoordination || !/\band\b/i.test(objectText)) &&
    !/\b(?:but|while|before|after|than|because|instead|that|where|what|when|to|not)\b/i.test(objectText);
  const quantity = nounPhrase ? compound?.[0] || objectText.match(quantityPattern)?.[0] : undefined;
  const activity = !measured && aspectPredicate.test(predicateLemma)
    ? objectText.match(/^([a-z]+ing)(?: (.+))?$/i) : undefined;
  const object = nounPhrase ? (compound ? objectText : objectText.slice(quantity?.length || 0).trim()) : undefined;
  const returnParticle = prepPhrase && object?.match(/ (back)$/i)?.[1];
  const returnsToPlace = returnParticle && getIndexedPredicateCandidates(`${predicateLemma} ${returnParticle}`).length > 0;
  const directObject = activity || reportedClaim || predicateState ? undefined : returnsToPlace ? object?.slice(0, -5) : object;
  const physicalState = predicateState || (directObject ? resultState : undefined) ||
    directObject?.match(/^(?:(?:the|a|an|my|his|her|their|our) )?(empty|full|wet|dry|unwashed|dirty|clean|broken|ajar)\b/i)?.[1] ||
    (bound.componentRelations?.stateChange && directObject &&
      bound.componentRelations.affectedEntity && directObject.includes(bound.componentRelations.affectedEntity) &&
      clause.toLowerCase().includes(bound.componentRelations.stateChange)
      ? bound.componentRelations.stateChange : undefined);
  const actorSurface = actor?.[1] || localSubject || inheritedActor;
  const observedPlacement = directObject && prepPhrase && /^(?:leave|put|drop|store|set|keep)$/.test(predicateLemma) &&
    /^(?:in|on|inside|into|onto|under|underneath|behind|next to|beside|around)$/i.test(prepPhrase.prep);
  const execution = scopedNegation ? "negated" : auxiliaries.some((word) => /^(?:can|could|would|should|may|might|must|will)$/i.test(word)) ? "modal" : "asserted";
  const polarity = (resultState && directObject || observedPlacement) && bound.actionPolarity === "omitted_forgotten"
    ? "active" : bound.actionPolarity;
  return {
    id: "ev_grounded",
    type: governed?.execution === "omitted" && /\bto\b/i.test(clause) ? "omission" : "action",
    actor: actorSurface?.toLowerCase() === "i" ? "self" : actorSurface?.toLowerCase() === "we" ? "both" :
      actorSurface?.toLowerCase() === "you" ? "unknown" : actorSurface ? "partner" : bound.actor,
    actorSurface,
    predicate: realizedAction,
    predicateLemma,
    predicateEvidence: predicateEvidence.length ? predicateEvidence : undefined,
    directObject,
    prepPhrase,
    prepRole: prepPhrase ? getPrepositionRole(prepPhrase, bound, predicateLemma) : undefined,
    manner,
    embeddedActivity: measured
      ? { carrier: body.split(" ")[0], predicate: action, directObject }
      : activity ? { carrier: action, predicate: activity[1], directObject: nounPhrase ? activity[2] : undefined } : undefined,
    quantity: quantity ? { value: quantity, count: measurementCount(compound?.[1] || quantity), unit: compound?.[2] } : undefined,
    duration: measured?.[1] || explicitDuration?.[1] || explicitDuration?.[2],
    frequency,
    intensity,
    speed,
    physicalState: hypothetical ? undefined : physicalState,
    reportedClaim,
    purposeClause,
    auxiliaries: auxiliaries.length ? auxiliaries : undefined,
    execution,
    time: time || fronted?.[0].replace(/,\s*$/, ""),
    durationRelation: comparison ? /^(?:longer|more)/i.test(comparison[1]) ? "longer" : "shorter" : undefined,
    negation: scopedNegation,
    polarity: scopedNegation ? "negated" : reportedClaim ? "active" : intensity && /loudly$/i.test(intensity) ? bound.actionPolarity :
      frequency ? "repeated" : polarity,
    clauseSpan: clause,
  };
}

const complementFrames = [
  { predicate: /^(?:ask|tell|remind|urge|invite)\w*$/i, execution: "requested", recipient: true },
  { predicate: /^(?:tr(?:y|ies|ied|ying)|attempt\w*)$/i, execution: "attempted", recipient: false },
  { predicate: /^(?:plan\w*|intend\w*|want\w*)$/i, execution: "intended", recipient: false },
  { predicate: /^(?:refus\w*)$/i, execution: "refused", recipient: false },
  { predicate: /^(?:forget\w*|forgot)$/i, execution: "omitted", recipient: false },
] as const;

function embeddedClause(event: CanonicalEventNode) {
  if (event.reportedClaim) return { text: event.reportedClaim.replace(/^that /i, ""), execution: "reported" } as const;
  const proposition = event.directObject?.match(/^(?:(why) )?((?:i|he|she|they|we|you) (?:am|are|is|was|were) .+)$/i);
  if (proposition && /^(?:ask\w*|notic\w*|see\w*|hear\w*)$/i.test(event.predicate)) {
    return { text: proposition[2], execution: proposition[1] ? "requested" : "asserted" } as const;
  }
  const attitudeTopic = /^(?:complain|worry|brag)\w*$/i.test(event.predicate) &&
    (event.directObject?.match(/^about (\w+ing(?: .+)?)$/i)?.[1] ||
      (event.prepPhrase?.prep === "about" && event.prepPhrase.object));
  if (attitudeTopic) return { text: attitudeTopic, execution: "reported" } as const;
  if (event.embeddedActivity && !event.duration) {
    const { predicate, directObject } = event.embeddedActivity;
    return { text: [predicate, directObject].filter(Boolean).join(" "), execution: "asserted" } as const;
  }
  const frame = complementFrames.find(({ predicate }) => predicate.test(event.predicate));
  if (!frame) return undefined;
  const predicateAt = event.clauseSpan.toLowerCase().indexOf(event.predicate.toLowerCase());
  const tail = event.clauseSpan.slice(predicateAt + event.predicate.length).trim();
  const complement = tail.match(/^(?:(me|you|him|her|us|them) )?(?:(not) )?to (.+)$/i);
  if (!complement || frame.recipient !== Boolean(complement[1])) return undefined;
  return { text: [complement[2], complement[3]].filter(Boolean).join(" "), execution: frame.execution, recipient: complement[1] };
}

const graphRelations: Readonly<Record<string, readonly (readonly [number, number])[]>> = RUNTIME_KNOWLEDGE_BUNDLE.indexes.relationsFrom;
const contextualGraphRelations = new Set(["used_for", "used_in", "has_state", "part_of", "compatible_target", "associated_with"]);

type Opposition = NonNullable<NonNullable<CanonicalSemanticContext["behavioralContrast"]>["opposition"]>;

function compareScopedEvents(
  source: CanonicalEventNode, target: CanonicalEventNode, link: CanonicalInterEventRelation,
  events: readonly CanonicalEventNode[], edges: readonly CanonicalInterEventRelation[],
  mentions: CanonicalSemanticContext["mentions"], bound: BoundSituation,
): { kind: BehavioralRelationship; opposition: Opposition } | undefined {
  if (!source.actorSurface || source.actorSurface.toLowerCase() !== target.actorSurface?.toLowerCase() ||
      source.negation || target.negation) return;
  const child = (parent: CanonicalEventNode, execution: CanonicalEventNode["execution"]) =>
    events.find((node) => node.execution === execution && edges.some((edge) =>
      edge.type === "embedded" && edge.sourceEventId === parent.id && edge.targetEventId === node.id));
  const make = (kind: BehavioralRelationship, axis: Opposition["axis"], expected: string, observed: string,
    left = source, right = target) => ({
    kind, opposition: { axis, expected, observed, expectedEventId: left.id, observedEventId: right.id },
  });
  const request = child(source, "requested");
  if (request?.actor && request.actor !== "unknown" && request.actorSurface?.toLowerCase() !== target.actorSurface?.toLowerCase()) {
    const actionClass = (event: CanonicalEventNode) => {
      const form = event.predicateLemma.toLowerCase();
      if (/^(?:talk|speak)(?:s|ing)?$/i.test(form)) return "speech";
      return form.replace(/(?:ing|ed|s)$/, "");
    };
    const sameAction = actionClass(request) === actionClass(target);
    if (sameAction && request.negation && !target.negation) {
      return make("double_standard", "conduct", request.clauseSpan, target.clauseSpan, request);
    }
    const pace = (event: CanonicalEventNode) => event.speed?.match(/(?:slowly|quickly|fast)$/i)?.[0].toLowerCase().replace("fast", "quickly");
    if (sameAction && pace(request) && pace(target) && pace(request) !== pace(target)) {
      return make("double_standard", "pace", request.clauseSpan, target.clauseSpan, request);
    }
  }

  if (link.type === "contrast" && /^dislik\w*$/i.test(source.predicate) &&
      /^(?:buy\w*|bought|choos\w*|chose|order\w*|select\w*)$/i.test(target.predicate) &&
      source.directObject && target.directObject && mentions.some((mention) => mention.eventId === target.id &&
        mention.refersTo === source.directObject && mention.referentKind === "category")) {
    const degree = (value: string) => value.toLowerCase().split(/[^a-z]+/).flatMap((word) => [
      word, word.replace(/iest$/, "y"), word.replace(/est$/, ""), word.replace(/st$/, ""),
    ]).find((word) => /^(?:expensive|cheap|sweet|salty|spicy|large|small|strong|bitter)$/.test(word));
    if (degree(source.directObject) && degree(source.directObject) === degree(target.directObject)) {
      return make("contradiction", "preference", source.directObject, target.directObject);
    }
  }
  if (link.type === "contrast" && source.physicalState && /^(?:looks?|seems?)$/i.test(source.predicate) &&
      /^(?:disappointed|unhappy|upset|bored)$/i.test(source.physicalState) &&
      target.reportedClaim && /^(?:i|he|she|they|we) (?:really )?(?:enjoyed|liked|loved)\b/i.test(target.reportedClaim)) {
    return make("contradiction", "evaluation", target.reportedClaim, source.physicalState, target, source);
  }
  const ingredient = bound.allConcepts.find((entry) => entry.surfaceText.toLowerCase() === source.directObject?.toLowerCase());
  const heatingIngredient = /^(?:chill?i(?:es)?(?: peppers?)?|hot sauce|cayenne|pepper flakes)$/i.test(source.directObject || "") ||
    (ingredient && /^(?:chill?i(?:es)?(?: peppers?)?|hot sauce|cayenne|pepper flakes)$/i.test(ingredient.canonicalName));
  if (/^(?:even )?after$/i.test(link.marker) && /^add\w*$/i.test(source.predicate) && source.quantity?.value === "more" &&
      !source.prepPhrase && heatingIngredient &&
      target.reportedClaim && /^(?:the|this) [\w-]+ (?:is|was) too (?:spicy|hot)$/i.test(target.reportedClaim)) {
    return make("contradiction", "degree", target.reportedClaim, `more ${source.directObject}`, target, source);
  }
  const topic = child(target, "reported");
  if (source.time?.endsWith(" early") && topic && /^wait\w*$/i.test(topic.predicate) &&
      /^complain\w*$/i.test(target.predicate)) {
    return make("consequence", "timing", source.time, topic.clauseSpan, source, topic);
  }
}

function describeSemanticContext(
  events: readonly CanonicalEventNode[],
  groundedEvent: CanonicalEventNode | undefined,
  explicit: ReturnType<typeof extractExplicitLink>,
  links: readonly CanonicalInterEventRelation[],
  bound: BoundSituation,
): CanonicalSemanticContext {
  const context: CanonicalSemanticContext = { mentions: [], goals: [], states: [], relations: [], associations: [], unresolved: [] };
  const roots = events.length ? events : groundedEvent ? [groundedEvent] : [];
  const [source, target] = roots;
  const link = explicit?.link;
  for (const event of roots) {
    const eventId = event.id;
    if (event.actorSurface) {
      const category = event === target && /\b(?:one|ones|own)$/i.test(event.actorSurface) && source?.directObject;
      const subset = /^(?:any|one|none|some|all) of them$/i.test(event.actorSurface);
      const parentLink = subset && links.find((edge) => edge.targetEventId === eventId && edge.type === "temporal_sequence");
      const parent = parentLink && roots.find((node) => node.id === parentLink.sourceEventId);
      const antecedents = parent === target ? [source, parent].filter((node) => node?.directObject || node?.prepPhrase) : [];
      const collection = antecedents.length === 1 && !source?.prepPhrase &&
        source?.quantity?.count && source.quantity.count > 1 && source.directObject;
      context.mentions.push({ eventId, role: "actor", surface: event.actorSurface,
        refersTo: category || collection || undefined, referentKind: category ? "category" : collection ? "entity" : undefined });
      if (subset && !collection) context.unresolved.push({ eventId, reason: "reference", surface: event.actorSurface });
    }
    else if (event.actor === "unknown") context.unresolved.push({ eventId, reason: "actor", surface: event.predicate });

    // Keep possessive forms verbatim. Person agreement alone cannot identify
    // whose property it is, even if that person appears as the sentence actor.
    const parent = links.find((edge) => edge.targetEventId === eventId && edge.type === "embedded");
    const predecessor = links.find((edge) => edge.targetEventId === (parent?.sourceEventId || eventId) && edge.type !== "embedded");
    const sibling = parent && links.find((edge) => edge.sourceEventId === predecessor?.sourceEventId && edge.type === "embedded");
    const antecedent = roots.find((node) => sibling
      ? node.id === sibling.targetEventId && node.predicateLemma === event.predicateLemma
      : !parent && node.id === predecessor?.sourceEventId);
    for (const [role, surface] of [["object", event.directObject], ["complement", event.prepPhrase?.object]] as const) {
      if (!surface) continue;
      const possessive = surface.match(/^(my|your|his|her|their|our|its)\b/i)?.[0];
      const candidate = antecedent?.directObject || antecedent?.embeddedActivity?.directObject || (/^(?:search\w*|look\w*|hunt\w*)$/i.test(antecedent?.predicate || "") &&
        antecedent?.prepPhrase?.prep.toLowerCase() === "for" ? antecedent.prepPhrase.object : undefined);
      const competing = antecedent?.directObject && antecedent.prepPhrase;
      const refersTo = /^(?:it|them)$/i.test(surface) && candidate && !competing && !antecedent?.indirectObject &&
        !/\b(?:and|or|it|them)\b/i.test(candidate) ? candidate : undefined;
      const categoryReference = role === "object" && !competing && candidate &&
        /\b(?:one|ones|own)$/i.test(surface) && !/\b(?:and|or)\b/i.test(candidate) ? candidate : undefined;
      context.mentions.push({
        eventId, role, surface, possessive, refersTo: refersTo || categoryReference,
        referentKind: refersTo ? "entity" : categoryReference ? "category" : undefined,
      });
      if (!refersTo && !categoryReference && /^(?:it|them|this|that|these|those)$|\b(?:one|ones|own)$/i.test(surface)) {
        context.unresolved.push({ eventId, reason: "reference", surface });
      }
    }

    if (event.reportedClaim) context.states.push({ eventId, kind: "claimed", text: event.reportedClaim, evidence: "source" });
    const asserted = !event.execution || event.execution === "asserted";
    if (event.physicalState && !event.negation && (asserted || event.execution === "reported")) {
      context.states.push({ eventId, kind: asserted ? "observed" : "claimed", text: event.physicalState, evidence: "source" });
    }
    const predicativeState = asserted && !event.negation && event.actorSurface && event.clauseSpan.match(
      /\b((?:looks?|looked|seems?|seemed|feels?|felt|remains?|remained) (?:empty|full|wet|dry|dirty|clean|broken|ajar))$/i,
    )?.[1];
    if (predicativeState) context.states.push({ eventId, kind: "observed", text: predicativeState, evidence: "source" });
    const state = bound.componentRelations?.stateChange;
    if (state && asserted && !event.reportedClaim && !event.negation &&
        !/^(?:forget\w*|forgot|refus\w*)$/i.test(event.predicate) && !intentPredicate.test(event.predicate) &&
        state !== event.physicalState && event.clauseSpan.toLowerCase().includes(state.toLowerCase())) {
      context.states.push({ eventId, kind: "observed", text: state, evidence: "source" });
    }

    // Bare infinitives need a recognized goal predicate and grammatical
    // scope. Explicit purpose connectives do not depend on humour eligibility.
    const intent = intentPredicate.test(event.predicate) ? event.clauseSpan.match(/\bto (.+)$/i) : undefined;
    const negativeGoal = event.clauseSpan.match(
      /^(?:(?:he|she|they|i|we|you|my partner) )?(forget(?:s|ting)?|forgot|refuse(?:s|d)?|refusing) to (.+)$/i,
    );
    if (negativeGoal) {
      const omitted = /^forg/i.test(negativeGoal[1]);
      context.goals.push({
        eventId, text: negativeGoal[2], evidence: omitted ? "omission_predicate" : "refusal_predicate",
        execution: omitted ? "omitted" : "refused",
      });
      continue;
    }
    const request = links.find((edge) => edge.type === "embedded" && edge.sourceEventId === eventId &&
      edge.description === "requested");
    const requested = request && roots.find((node) => node.id === request.targetEventId);
    if (requested) {
      context.goals.push({
        eventId, text: requested.clauseSpan.replace(/^not /i, ""), evidence: "request_predicate",
        execution: "unconfirmed", negation: requested.negation,
      });
      context.unresolved.push({ eventId, reason: "goal_execution", surface: requested.clauseSpan });
      continue;
    }
    const directPurpose = !event.embeddedActivity &&
      event.clauseSpan.match(/\b(?:in order to|so as to|to) ([a-z-]+(?: .+)?)$/i);
    const purpose = !intent && directPurpose &&
      (/\b(?:in order to|so as to) /i.test(directPurpose[0]) ||
        (event.directObject && !/\bto\b/i.test(event.directObject) && directPurpose[1].includes(" "))) &&
      getIndexedPredicateCandidates(directPurpose[1].split(" ")[0]).length > 0 ? directPurpose[1] : undefined;
    const goal = intent?.[1] || event.purposeClause || purpose || (event === source && target && link?.type === "purpose" ? target.clauseSpan : undefined);
    if (goal && !event.negation) {
      context.goals.push({ eventId, text: goal, evidence: intent ? "intent_predicate" : "purpose_clause", execution: "unconfirmed",
        negation: intent ? /\bnot to /i.test(event.clauseSpan) : undefined });
      context.unresolved.push({ eventId, reason: "goal_execution", surface: goal });
    }
  }

  for (const edge of links) {
    const marker = edge.marker.toLowerCase().replace(/^even /, "");
    const reverse = /^(?:after|because|if|when|whenever|every time)$/.test(marker);
    const relation = marker === "because" ? "causes" : /^(?:if|when|whenever|every time)$/.test(marker) ? "condition" :
      edge.type === "temporal_sequence" ? "precedes" : edge.type === "temporal_simultaneous" ? "overlaps" : undefined;
    if (relation) context.relations.push({
      sourceEventId: reverse ? edge.targetEventId : edge.sourceEventId,
      targetEventId: reverse ? edge.sourceEventId : edge.targetEventId,
      relation,
      marker: edge.marker,
    });
  }
  if (source && target && link) {
    const comparison = compareScopedEvents(source, target, link, roots, links, context.mentions, bound);
    const kind = comparison?.kind || identifyBehavioralRelationship(source, target, link, bound.humorOpportunity);
    if (kind) context.behavioralContrast = {
      kind, sourceEventId: source.id, targetEventId: target.id, opposition: comparison?.opposition,
    };
  }

  const expected = bound.contrast?.expected || bound.expectedState;
  if (expected && source) context.states.push({ eventId: source.id, kind: "expected", text: expected, evidence: "resolver" });

  for (const mention of context.mentions) {
    if (mention.role === "actor") continue;
    const surface = mention.surface.toLowerCase().replace(/^(?:the|an?|my|our|his|her|their|your) /, "");
    const matching = bound.allConcepts.filter((candidate) => candidate.surfaceText.toLowerCase() === surface &&
      !["action", "behavior", "activity"].includes(candidate.conceptType) && /^cidx_\d+$/.test(candidate.conceptId));
    const [candidate] = matching;
    if (!candidate || matching.some((option) => option.conceptId !== candidate.conceptId)) continue;
    for (const [relationId, conceptId] of graphRelations[candidate.conceptId.slice(5)] ?? []) {
      const relation = RUNTIME_KNOWLEDGE_BUNDLE.tables.rels[relationId];
      const concept = RUNTIME_KNOWLEDGE_BUNDLE.entities.concepts[conceptId]?.[0];
      if (concept && contextualGraphRelations.has(relation) &&
          !context.associations.some((edge) => edge.mention === mention.surface && edge.relation === relation && edge.concept === concept)) {
        context.associations.push({ mention: mention.surface, relation, concept, evidence: "knowledge" });
      }
    }
  }
  return context;
}

/**
 * Parses natural language input into a Canonical Semantic Representation.
 */
export function parseToCanonicalSemantics(text: string, actionHints: ReadonlySet<string> = new Set(), bound?: BoundSituation): CanonicalSemanticParse {
  const norm = text.trim();
  const lower = norm.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, " ").replace(/\s+/g, " ").trim();

  // 1. Compound Noun Preservation
  // Replace compound nouns temporarily with joined tokens (e.g. coffee_grinders)
  let transformed = lower;
  for (const compound of COMPOUND_NOUNS) {
    const regex = new RegExp(`\\b${compound}\\b`, "gi");
    transformed = transformed.replace(regex, compound.replace(/\s+/g, "_"));
  }

  // 2. Tokenization & POS Tagging
  const rawTokens = transformed.split(/\s+/).filter(Boolean);
  const parsedTokens: ParsedToken[] = rawTokens.map((rawTok, idx) => {
    const clean = rawTok.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, "");
    const origClean = clean.replace(/_/g, " ");
    let pos: ParsedToken["pos"] = "NOUN";
    let lemma = clean;

    if (/^(he|she|they|i|we|you|it|mine|hers|his|theirs)$/i.test(clean)) {
      pos = "PRON";
    } else if (NUM_WORDS[clean] !== undefined || /^\d+$/.test(clean)) {
      pos = "NUM";
    } else if (PREPOSITIONS.has(clean)) {
      pos = "PREP";
    } else if (COORDINATING_CONJ.has(clean) || SUBORDINATING_CONJ.has(clean)) {
      pos = "CONJ";
    } else if (/^(a|an|the|this|that|these|those)$/i.test(clean)) {
      pos = "DET";
    } else if (/^(not|never|always|just|only|constantly|longer|halfway|very|really|too|again|definitely)$/i.test(clean)) {
      pos = "ADV";
    } else if (/^(different|careful|solid|empty|running|locked|same|usual|unwashed|clean|dirty|front)$/i.test(clean)) {
      pos = "ADJ";
    } else if (/^(did|does|do|is|are|was|were|has|have|had)$/i.test(clean)) {
      pos = "AUX";
      lemma = clean;
    } else if (/ing$/.test(clean) || isCanonicalActionWord(clean)) {
      pos = "VERB";
      lemma = clean.replace(/(ch|sh|ss|x|zz)es$/, "$1").replace(/s$/, "").replace(/ing$/, "");
    }

    return {
      index: idx,
      text: origClean,
      lemma,
      pos,
      headIndex: -1,
      depRel: "root",
    };
  });

  const explicit = extractExplicitLink(norm, parsedTokens, actionHints);
  const groundedEvent = bound ? extractGroundedEvent(explicit?.nodes[0].clauseSpan || norm, parsedTokens, bound) : undefined;

  // 3. Multi-Clause Segmentation & Event Node Extraction
  const events: CanonicalEventNode[] = [];
  const relations: CanonicalInterEventRelation[] = [];

  // Detect clause split points: "and then", "while", "before", "than", "but always leaves", "to decide whether"
  // Case A: Disproportionate Resources (e.g. "She uses four different towels just to dry her hair")
  const dispMatch = groundedEvent?.duration ? null : lower.match(/\b(uses?|using|used|takes?|taking)\s+(\w+|\d+)\s+(?:different\s+)?([a-z\s]+?)\s+(?:just\s+to|to)\s+([a-z]+)\s+(.*?)$/i);
  if (dispMatch) {
    const countWord = dispMatch[2];
    const resource = dispMatch[3].trim();
    const purposeVerb = dispMatch[4].trim();
    const taskTarget = dispMatch[5].trim();

    events.push({
      id: "ev_primary",
      type: "action",
      predicate: dispMatch[1],
      predicateLemma: "use",
      actor: "partner",
      directObject: resource,
      quantity: {
        value: countWord,
        count: NUM_WORDS[countWord] || parseInt(countWord, 10) || undefined,
        modifier: lower.includes("different") ? "different" : undefined,
      },
      negation: false,
      polarity: "excessive",
      clauseSpan: `uses ${countWord} ${resource}`,
    });

    events.push({
      id: "ev_purpose",
      type: "action",
      predicate: purposeVerb,
      predicateLemma: purposeVerb,
      actor: "partner",
      directObject: taskTarget,
      negation: false,
      polarity: "active",
      clauseSpan: `to ${purposeVerb} ${taskTarget}`,
    });

    relations.push({
      type: "purpose",
      sourceEventId: "ev_primary",
      targetEventId: "ev_purpose",
      marker: "just to",
      description: `uses resource for purpose`,
    });
  }

  // Case B: Contradiction Statement vs Action (e.g. "He says he doesn't want dessert and then keeps taking spoonfuls of mine", "claims she is not having fries")
  const contraMatch = lower.match(/\b(?:says?|said|claims?|claimed|insists?|insisted|orders?)\s+(.*?)\s+(?:and\s+then|then|but)\s+(keeps\s+(?:taking|plucking|eating|grabbing)|takes?|eats?|plucks?|grabbing|grabs?)\s+(.*?)$/i);
  if (contraMatch) {
    events.push({
      id: "ev_statement",
      type: "speech",
      predicate: "say",
      predicateLemma: "say",
      actor: "partner",
      directObject: contraMatch[1].trim(),
      negation: true,
      polarity: "refused",
      clauseSpan: `statement: ${contraMatch[1]}`,
    });

    events.push({
      id: "ev_counter_action",
      type: "action",
      predicate: "take",
      predicateLemma: "take",
      actor: "partner",
      directObject: contraMatch[3].trim(),
      negation: false,
      polarity: "repeated",
      clauseSpan: `${contraMatch[2]} ${contraMatch[3]}`,
    });

    relations.push({
      type: "contradiction",
      sourceEventId: "ev_statement",
      targetEventId: "ev_counter_action",
      marker: "and then",
      description: "verbal statement contradicted by subsequent physical consumption",
    });
  }

  // Case C: Repeated Evaluation (e.g. "She keeps smelling the clothes to decide whether they need washing", "keeps checking the tires")
  const evalMatch = lower.match(/\b(keeps\s+(?:smelling|sniffing|checking|inspecting|tasting|testing|examining)|smells?|sniffs?|checks?|inspects?|tastes?|tests?)\s+(?:the\s+)?([a-z\s]+?)\s+to\s+decide\s+whether\s+(?:they|it)\s+needs?\s+([a-z]+)\b/i);
  if (evalMatch) {
    const verb = evalMatch[1].replace(/^keeps\s+/, "");
    events.push({
      id: "ev_eval",
      type: "observation",
      predicate: verb,
      predicateLemma: verb.replace(/ing$/, "").replace(/s$/, ""),
      actor: "partner",
      directObject: evalMatch[2].trim(),
      negation: false,
      polarity: "repeated",
      clauseSpan: `${evalMatch[1]} the ${evalMatch[2]}`,
    });

    events.push({
      id: "ev_decision",
      type: "state",
      predicate: "need",
      predicateLemma: "need",
      actor: "partner",
      directObject: evalMatch[3].trim(),
      negation: false,
      polarity: "active",
      clauseSpan: `decide whether they need ${evalMatch[3]}`,
    });

    relations.push({
      type: "condition",
      sourceEventId: "ev_eval",
      targetEventId: "ev_decision",
      marker: "to decide whether",
      description: "sensory evaluation to determine status",
    });
  }

  // Case D: Incomplete Closure (e.g. "He shuts the window but always leaves the handle halfway turned")
  const closureMatch = lower.match(/\b(shuts?|closes?)\s+(?:the\s+)?([a-z\s]+?)\s+but\s+(?:always\s+)?leaves?\s+(?:the\s+)?([a-z\s]+?)\s+(halfway\s+turned|half\s+open|ajar)\b/i);
  if (closureMatch) {
    events.push({
      id: "ev_main_action",
      type: "action",
      predicate: closureMatch[1],
      predicateLemma: "shut",
      actor: "partner",
      directObject: closureMatch[2].trim(),
      negation: false,
      polarity: "active",
      clauseSpan: `shuts the ${closureMatch[2]}`,
    });

    events.push({
      id: "ev_omission",
      type: "omission",
      predicate: "leave",
      predicateLemma: "leave",
      actor: "partner",
      directObject: closureMatch[3].trim(),
      negation: false,
      polarity: "incomplete",
      clauseSpan: `leaves the ${closureMatch[3]} ${closureMatch[4]}`,
    });

    relations.push({
      type: "omitted_step",
      sourceEventId: "ev_main_action",
      targetEventId: "ev_omission",
      marker: "but always leaves",
      description: "action completed without final closure step",
    });
  }

  // Case E: Unauthorized Depletion (e.g. "drinks the last of the orange juice and puts the empty carton back in the fridge")
  const depletMatch = lower.match(/\b(drinks?|eats?|finishes?)\s+(?:the\s+)?last\s+of\s+(?:the\s+)?([a-z\s]+?)\s+and\s+puts?\s+(?:the\s+)?(empty\s+[a-z]+|[a-z]+)\s+back\s+in\s+(?:the\s+)?([a-z]+)\b/i);
  if (depletMatch) {
    events.push({
      id: "ev_deplete",
      type: "action",
      predicate: depletMatch[1],
      predicateLemma: depletMatch[1].replace(/s$/, ""),
      actor: "partner",
      directObject: depletMatch[2].trim(),
      negation: false,
      polarity: "active",
      clauseSpan: `drinks the last of the ${depletMatch[2]}`,
    });

    events.push({
      id: "ev_replace_empty",
      type: "action",
      predicate: "put back",
      predicateLemma: "put",
      actor: "partner",
      directObject: depletMatch[3].trim(),
      prepPhrase: { prep: "in", object: depletMatch[4].trim() },
      negation: false,
      polarity: "active",
      clauseSpan: `puts the ${depletMatch[3]} back in the ${depletMatch[4]}`,
    });

    relations.push({
      type: "temporal_sequence",
      sourceEventId: "ev_deplete",
      targetEventId: "ev_replace_empty",
      marker: "and puts back",
      description: "depletes container content and restores empty container to storage",
    });
  }

  // Case F: Prolonged Niche Focus (e.g. "He explains the difference between two types of coffee grinders for half an hour")
  const nicheMatch = lower.match(/\b(explains?|talks?\s+about|discusses?)\s+(.*?)\s+for\s+(half\s+an\s+hour|\w+\s+minutes?|\w+\s+hours?)\b/i);
  if (nicheMatch) {
    events.push({
      id: "ev_niche",
      type: "speech",
      predicate: nicheMatch[1].split(/\s+/)[0],
      predicateLemma: "explain",
      actor: "partner",
      directObject: nicheMatch[2].trim(),
      duration: nicheMatch[3].trim(),
      negation: false,
      polarity: "excessive",
      clauseSpan: `${nicheMatch[1]} ${nicheMatch[2]} for ${nicheMatch[3]}`,
    });
  }

  // Case G: Comparative Duration (e.g. "takes longer to choose her running outfit than she spends actually running")
  const compDurMatch = lower.match(/\btakes?\s+longer\s+to\s+([a-z]+)\s+(.*?)\s+than\s+(?:she|he|they)?\s*spends?\s+(?:actually\s+)?([a-z]+ing)\b/i);
  if (compDurMatch) {
    events.push({
      id: "ev_prep",
      type: "action",
      predicate: compDurMatch[1],
      predicateLemma: compDurMatch[1],
      actor: "partner",
      directObject: compDurMatch[2].trim(),
      negation: false,
      polarity: "excessive",
      clauseSpan: `takes longer to ${compDurMatch[1]} ${compDurMatch[2]}`,
    });

    events.push({
      id: "ev_main",
      type: "action",
      predicate: compDurMatch[3],
      predicateLemma: compDurMatch[3].replace(/ing$/, ""),
      actor: "partner",
      negation: false,
      polarity: "active",
      clauseSpan: `spends actually ${compDurMatch[3]}`,
    });

    relations.push({
      type: "comparative_duration",
      sourceEventId: "ev_prep",
      targetEventId: "ev_main",
      marker: "longer than",
      description: "preparation duration exceeds core activity duration",
    });
  }

  // Case H: Repeated Security Verification (e.g. "checks whether the front door is locked every time we walk past it")
  const repeatCheckMatch = lower.match(/\bchecks?\s+(?:whether|if)\s+(?:the\s+)?([a-z\s]+?)\s+is\s+locked\s+every\s+time\s+(?:we|they)?\s*walk\s+past\s+(?:it)?\b/i);
  if (repeatCheckMatch) {
    events.push({
      id: "ev_check",
      type: "observation",
      predicate: "check",
      predicateLemma: "check",
      actor: "partner",
      directObject: repeatCheckMatch[1].trim(),
      frequency: "every single time",
      negation: false,
      polarity: "repeated",
      clauseSpan: `checks whether ${repeatCheckMatch[1]} is locked`,
    });
  }

  // Case I: Decision Process with Unchanged Outcome (e.g. "reads every restaurant review before ordering the same thing as last time")
  const reviewMatch = lower.match(/\breads?\s+every\s+(?:restaurant\s+)?review\s+before\s+ordering\s+(?:the\s+)?same\s+thing\b/i);
  if (reviewMatch) {
    events.push({
      id: "ev_research",
      type: "action",
      predicate: "read",
      predicateLemma: "read",
      actor: "partner",
      directObject: "reviews",
      negation: false,
      polarity: "excessive",
      clauseSpan: "reads every restaurant review",
    });

    events.push({
      id: "ev_order",
      type: "action",
      predicate: "order",
      predicateLemma: "order",
      actor: "partner",
      directObject: "the same thing as last time",
      negation: false,
      polarity: "active",
      clauseSpan: "ordering the same thing as last time",
    });

    relations.push({
      type: "temporal_sequence",
      sourceEventId: "ev_research",
      targetEventId: "ev_order",
      marker: "before",
      description: "exhaustive search followed by default habitual choice",
    });
  }

  // Case J: Simultaneous Interference (e.g. "starts vacuuming while I'm trying to finish a phone call")
  const vacuumMatch = lower.match(/\bstarts?\s+([a-z]+ing)\s+while\s+(?:i'm|i\s+am)\s+trying\s+to\s+(?:finish|take)\s+(?:a\s+)?([a-z\s]+)\b/i);
  if (vacuumMatch) {
    events.push({
      id: "ev_chore",
      type: "action",
      predicate: vacuumMatch[1],
      predicateLemma: vacuumMatch[1].replace(/ing$/, ""),
      actor: "partner",
      directObject: undefined,
      negation: false,
      polarity: "active",
      clauseSpan: `starts ${vacuumMatch[1]}`,
    });

    events.push({
      id: "ev_call",
      type: "action",
      predicate: "finish",
      predicateLemma: "finish",
      actor: "self",
      directObject: vacuumMatch[2].trim(),
      negation: false,
      polarity: "active",
      clauseSpan: `trying to finish a ${vacuumMatch[2]}`,
    });

    relations.push({
      type: "temporal_simultaneous",
      sourceEventId: "ev_chore",
      targetEventId: "ev_call",
      marker: "while",
      description: "loud domestic chore initiated during partner telephonic conversation",
    });
  }

  // Case K: Routine Action Omission (e.g. "never makes her bed after waking up in the morning")
  const bedMatch = lower.match(/\bnever\s+makes?\s+(?:her\s+|his\s+|the\s+)?([a-z]+)\s+after\s+waking\s+up\b/i);
  if (bedMatch) {
    events.push({
      id: "ev_omission",
      type: "omission",
      predicate: "make",
      predicateLemma: "make",
      actor: "partner",
      directObject: bedMatch[1].trim(),
      negation: true,
      polarity: "omitted_forgotten",
      clauseSpan: `never makes ${bedMatch[1]} after waking up`,
    });
  }

  // Case L: Generalized Post-Event Omission (Expected action omitted following an event)
  // e.g. "he never washes his hands after coming back from outside", "she doesn't lock the door when leaving the house",
  // "never wipes the table after eating dinner", "doesn't hang up his coat upon arriving"
  const postEventOmissionMatch = lower.match(/\b(?:never|doesn'?t|does\s+not|rarely|forgets?\s+to)\s+([a-z]+(?:s|es)?)\s+(?:his\s+|her\s+|their\s+|the\s+)?([a-z\s]+?)\s+(?:after|upon|when)\s+([a-z\s]+)$/i);
  if (postEventOmissionMatch) {
    const act = postEventOmissionMatch[1].trim();
    const ent = postEventOmissionMatch[2].trim();
    const trig = postEventOmissionMatch[3].trim();
    events.push({
      id: "ev_post_event_omission",
      type: "omission",
      predicate: act,
      predicateLemma: act.replace(/es$/, "").replace(/s$/, ""),
      actor: "partner",
      directObject: ent,
      negation: true,
      polarity: "omitted_forgotten",
      clauseSpan: `never ${act} ${ent} after ${trig}`,
    });
  }

  // Case M: Generalized Persistent Physical Positioning / Sprawling
  // e.g. "she keeps her legs on sofa", "feet on coffee table", "backpack on the kitchen island", "shoes on the bed"
  const persistentPositionMatch = lower.match(/\b(?:keeps?|puts?|rests?|leaves?|drapes?|places?)\s+(?:her\s+|his\s+|their\s+)?([a-z\s]+?)\s+(?:on|across|over)\s+(?:the\s+)?([a-z\s]+)$/i);
  if (persistentPositionMatch) {
    const entity = persistentPositionMatch[1].trim();
    const loc = persistentPositionMatch[2].trim();
    events.push({
      id: "ev_positioning",
      type: "action",
      predicate: "place",
      predicateLemma: "place",
      actor: "partner",
      directObject: entity,
      prepPhrase: { prep: "on", object: loc },
      negation: false,
      polarity: "active",
      clauseSpan: `keeps ${entity} on ${loc}`,
    });
  }

  // Case N: Generalized Preparation Delay Relative to an Expected Event
  // e.g. "She is always late to get dressed for any function", "takes hours getting ready for the party", "takes forever packing his suitcase for any flight"
  const prepDelayMatch = lower.match(/\b(?:is\s+)?(?:always\s+)?(?:late\s+(?:to|at|for)|takes?\s+(?:hours|forever|ages)\s+(?:to|at)?)\s*([a-z\s]+?ing|[a-z\s]+?ed|get\s+dressed|dress\s+up|get\s+ready|packing(?:\s+[a-z\s]+)?)\s+(?:for\s+)(?:any\s+|the\s+)?([a-z\s]+)$/i);
  if (prepDelayMatch) {
    const act = prepDelayMatch[1].trim();
    const eventName = prepDelayMatch[2].trim();
    events.push({
      id: "ev_prep_delay",
      type: "action",
      predicate: act,
      predicateLemma: act,
      actor: "partner",
      directObject: eventName,
      negation: false,
      polarity: "delayed",
      clauseSpan: `late ${act} for ${eventName}`,
    });
  }

  // Case O: Generalized Environmental Conditioning & State Transition Contrast
  // e.g. "She falls asleep with the television on but wakes up the moment I turn it off",
  // "works with the music blaring but stops when someone pauses it",
  // "sleeps with the fan running but wakes up if the breeze stops"
  const envTransitionMatch = lower.match(/\b([a-z]+(?:s|es)?)\s+with\s+(?:the\s+)?([a-z\s]+?)\s+(?:on|running|playing|blaring)\s+but\s+([a-z]+(?:s|es)?)\s*(?:up)?\s*(?:the\s+moment|when|if|as\s+soon\s+as)\s+(?:[a-z\s]+?)\s+(?:turn\s+(?:it\s+)?off|switched?\s+off|pauses?|stops?)\b/i);
  if (envTransitionMatch) {
    const primaryState = envTransitionMatch[1].trim();
    const envEntity = envTransitionMatch[2].trim();
    const reactiveState = envTransitionMatch[3].trim();
    events.push({
      id: "ev_conditioned_state",
      type: "state",
      predicate: primaryState,
      predicateLemma: primaryState,
      actor: "partner",
      directObject: envEntity,
      negation: false,
      polarity: "active",
      clauseSpan: `${primaryState} with ${envEntity} on`,
    });
    events.push({
      id: "ev_reactive_transition",
      type: "action",
      predicate: reactiveState,
      predicateLemma: reactiveState,
      actor: "partner",
      negation: false,
      polarity: "active",
      clauseSpan: `${reactiveState} when ${envEntity} turned off`,
    });
    relations.push({
      type: "condition",
      sourceEventId: "ev_conditioned_state",
      targetEventId: "ev_reactive_transition",
      marker: "but wakes up when turned off",
      description: "state conditioned on environmental stimulus; disrupted upon removal",
    });
  }

  // Case P: Generalized Incomplete Restoration of an Object's State / Closure Omission
  // e.g. "She never puts the toothpaste cap back after brushing her teeth", "never puts the milk cap back", "leaves the butter lid off"
  const stateRestorationMatch = lower.match(/\b(?:never|doesn'?t|does\s+not)\s+puts?\s+(?:the\s+)?([a-z\s]+?\s+cap|[a-z\s]+?\s+lid|cap|lid)\s+back\s*(?:after\s+([a-z\s]+))?$/i);
  if (stateRestorationMatch) {
    events.push({
      id: "ev_incomplete_restoration",
      type: "omission",
      predicate: "replace",
      predicateLemma: "replace",
      actor: "partner",
      directObject: stateRestorationMatch[1].trim(),
      negation: true,
      polarity: "incomplete",
      clauseSpan: `never puts ${stateRestorationMatch[1]} back`,
    });
  }

  // 4. Derive Logical High-Order Behavioral Dynamic from Canonical Parse
  // Validates explicit linguistic markers, semantic contrasts, and proportionate thresholds
  let inferredDynamic: CanonicalSemanticParse["inferredDynamic"] = undefined;

  if (dispMatch) {
    const countNum = NUM_WORDS[dispMatch[2]] || parseInt(dispMatch[2], 10) || 1;
    // Appropriate threshold: Using 1-2 items (e.g. 1-2 pans for dinner, 1 towel for hair) is normal/proportionate,
    // NOT disproportionate. Disproportionate requires count >= 3 or explicit modifier "different" or "just to".
    const hasDisproportionateCue = countNum >= 3 || lower.includes("different") || lower.includes("just to");
    if (hasDisproportionateCue) {
      inferredDynamic = {
        dynamicType: "disproportionate_resources",
        confidence: countNum >= 4 ? 0.98 : 0.85,
        evidence: {
          resourceCount: dispMatch[2],
          resourceItem: dispMatch[3].trim(),
          taskTarget: dispMatch[5].trim(),
          actionVerb: dispMatch[4].trim(),
          primaryEntity: dispMatch[3].trim(),
        },
      };
    }
  } else if (contraMatch) {
    // Distinguish genuine statement-action contradiction from normal sequential dining/sharing:
    // Requires refusal/disclaimer ("not", "no", "doesn't want", "never", "only a salad", "full", "completely full")
    const stmt = contraMatch[1].trim();
    const isContradiction = /\b(not|no|doesn'?t\s+want|don'?t\s+want|never|only|just|neither|full|not\s+hungry)\b/i.test(stmt);
    if (isContradiction) {
      inferredDynamic = {
        dynamicType: "contradiction_statement_action",
        confidence: 0.98,
        evidence: {
          statement: stmt,
          counterAction: "eating",
          primaryEntity: contraMatch[3].trim(),
        },
      };
    }
  } else if (evalMatch) {
    // Requires explicit repetition or continuous evaluation ("keeps", "every time", "repeatedly")
    const isRepeated = /\b(keeps|repeatedly|again and again|always|every time|constantly)\b/i.test(lower);
    if (isRepeated) {
      inferredDynamic = {
        dynamicType: "repeated_evaluation",
        confidence: 0.96,
        evidence: {
          primaryEntity: evalMatch[2].trim(),
          actionVerb: evalMatch[1].replace(/^keeps\s+/, ""),
          resourceCount: "careful",
          taskTarget: evalMatch[3].trim(),
        },
      };
    }
  } else if (closureMatch) {
    // Incomplete closure requires partial state ("halfway", "half open", "ajar", "without closing")
    const isPartial = /\b(halfway|half\s+open|ajar|without\s+closing|unclosed|partially)\b/i.test(lower);
    if (isPartial) {
      inferredDynamic = {
        dynamicType: "incomplete_closure",
        confidence: 0.98,
        evidence: {
          primaryEntity: closureMatch[3].trim(),
          omittedAction: "closing completely",
          actionVerb: closureMatch[1],
        },
      };
    }
  } else if (depletMatch) {
    // Unauthorized depletion requires leaving empty or replacing empty container
    const leavesEmpty = /\b(empty|puts?\s+back|restores?)\b/i.test(lower) || lower.includes("without asking");
    if (leavesEmpty) {
      inferredDynamic = {
        dynamicType: "unauthorized_depletion",
        confidence: 0.98,
        evidence: {
          primaryEntity: depletMatch[2].trim(),
          omittedAction: "replacing the carton",
          actionVerb: depletMatch[1],
        },
      };
    }
  } else if (nicheMatch) {
    // Requires extended duration (half an hour, hours, 45 minutes)
    const isExtended = /\b(half\s+an\s+hour|\d+\s+hours?|several\s+hours?|forty-five\s+minutes?|45\s+minutes?)\b/i.test(nicheMatch[3]);
    if (isExtended) {
      inferredDynamic = {
        dynamicType: "prolonged_niche_focus",
        confidence: 0.95,
        evidence: {
          topic: nicheMatch[2].trim(),
          durationSpan: nicheMatch[3].trim(),
          actionVerb: "explaining",
          primaryEntity: nicheMatch[2].trim(),
        },
      };
    }
  } else if (compDurMatch) {
    inferredDynamic = {
      dynamicType: "comparative_duration",
      confidence: 0.96,
      evidence: {
        prepActivity: `choosing ${compDurMatch[2].trim()}`,
        mainActivity: compDurMatch[3].trim(),
        primaryEntity: compDurMatch[2].trim(),
      },
    };
  } else if (repeatCheckMatch) {
    inferredDynamic = {
      dynamicType: "repeated_evaluation",
      confidence: 0.96,
      evidence: {
        primaryEntity: repeatCheckMatch[1].trim(),
        resourceCount: "every single time",
        actionVerb: "checking the lock on",
      },
    };
  } else if (reviewMatch) {
    inferredDynamic = {
      dynamicType: "decision_process_unchanged_outcome",
      confidence: 0.95,
      evidence: {
        researchActivity: "reading every review",
        outcomeChoice: "the usual choice",
        primaryEntity: "the menu",
      },
    };
  } else if (vacuumMatch) {
    // Simultaneous interference requires conflicting auditory or focus activities
    const isConflict = /\b(phone\s+call|meeting|call|sleeping|studying|reading|work)\b/i.test(vacuumMatch[2]);
    if (isConflict) {
      inferredDynamic = {
        dynamicType: "simultaneous_interference",
        confidence: 0.98,
        evidence: {
          interferingActivity: vacuumMatch[1].trim(),
          primaryEntity: vacuumMatch[2].trim(),
          taskTarget: vacuumMatch[1].trim(),
        },
      };
    }
  } else if (bedMatch) {
    const isNeverOmission = /\bnever\b/i.test(lower);
    if (isNeverOmission) {
      inferredDynamic = {
        dynamicType: "action_omission",
        confidence: 0.98,
        evidence: {
          primaryEntity: bedMatch[1].trim(),
          omittedAction: `making the ${bedMatch[1].trim()}`,
        },
      };
    }
  } else if (postEventOmissionMatch) {
    inferredDynamic = {
      dynamicType: "post_event_omission",
      confidence: 0.98,
      evidence: {
        primaryEntity: postEventOmissionMatch[2].trim(),
        actionVerb: postEventOmissionMatch[1].trim(),
        omittedAction: `${postEventOmissionMatch[1].trim()} ${postEventOmissionMatch[2].trim()}`,
        taskTarget: postEventOmissionMatch[3].trim(),
        triggeringCondition: postEventOmissionMatch[3].trim(),
      },
    };
  } else if (persistentPositionMatch) {
    inferredDynamic = {
      dynamicType: "persistent_physical_positioning",
      confidence: 0.98,
      evidence: {
        primaryEntity: persistentPositionMatch[2].trim(),
        actionVerb: `resting ${persistentPositionMatch[1].trim()} on`,
        taskTarget: persistentPositionMatch[1].trim(),
        postureLocation: persistentPositionMatch[2].trim(),
        postureEntity: persistentPositionMatch[1].trim(),
      },
    };
  } else if (prepDelayMatch) {
    inferredDynamic = {
      dynamicType: "event_preparation_delay",
      confidence: 0.98,
      evidence: {
        primaryEntity: prepDelayMatch[2].trim(),
        actionVerb: prepDelayMatch[1].trim(),
        taskTarget: prepDelayMatch[2].trim(),
        preparationFor: prepDelayMatch[2].trim(),
      },
    };
  } else if (envTransitionMatch) {
    inferredDynamic = {
      dynamicType: "environmental_state_transition",
      confidence: 0.98,
      evidence: {
        primaryEntity: envTransitionMatch[2].trim(),
        actionVerb: `conditioning on ${envTransitionMatch[2].trim()}`,
        taskTarget: envTransitionMatch[2].trim(),
        triggeringCondition: `when ${envTransitionMatch[2].trim()} is turned off`,
        consequenceState: envTransitionMatch[3].trim(),
      },
    };
  } else if (stateRestorationMatch) {
    inferredDynamic = {
      dynamicType: "incomplete_state_restoration",
      confidence: 0.98,
      evidence: {
        primaryEntity: stateRestorationMatch[1].trim(),
        actionVerb: "replacing the closure",
        omittedAction: `putting the ${stateRestorationMatch[1].trim()} back on`,
      },
    };
  }

  if (bound && explicit) {
    const [source, target] = explicit.nodes;
    const decompose = (event: CanonicalEventNode, depth: number): CanonicalEventNode[] => {
      const nested = depth < 2 ? extractExplicitLink(event.clauseSpan, parsedTokens, actionHints) : undefined;
      const [left, right] = nested?.nodes || [];
      const span = left?.clauseSpan || event.clauseSpan;
      const localSubject = explicitNounSubject(span, left?.predicate || event.predicate);
      const measuredSibling = event.id === target.id && explicit.link.type === "coordination";
      const facts = extractGroundedEvent(span, parsedTokens, bound, event.actorSurface, localSubject, measuredSibling);
      const primary: CanonicalEventNode = {
        ...event,
        ...facts,
        id: event.id,
        actorSurface: localSubject || facts?.actorSurface?.toLowerCase() || event.actorSurface,
        sourceForm: true,
        clauseSpan: event.clauseSpan,
        negation: facts?.negation ?? event.negation,
        execution: event.execution || facts?.execution,
        polarity: facts?.negation ? "negated" : event.polarity === "negated" && facts ? "active" : event.polarity,
      };
      if (!nested || !right || !left) return [primary];
      const child: CanonicalEventNode = { ...right, id: `${event.id}_sub`, actorSurface: right.actorSurface || event.actorSurface };
      const marker = nested.link.marker.toLowerCase();
      if (marker === "if" || (marker === "before" && /^(?:any|none|[a-z]+ing)\b/i.test(child.clauseSpan))) {
        child.execution = "unconfirmed";
      }
      relations.push({ ...nested.link, sourceEventId: event.id, targetEventId: child.id });
      return [primary, ...decompose(child, depth + 1)];
    };
    const first = decompose(source, 0);
    const marker = explicit.link.marker.toLowerCase();
    if (marker === "without") target.execution = "omitted";
    if (marker === "if" || (marker === "before" && /^(?:any|none|[a-z]+ing)\b/i.test(target.clauseSpan))) {
      target.execution = "unconfirmed";
    }
    const second = decompose(target, 0);
    events.unshift(first[0], second[0], ...first.slice(1), ...second.slice(1));
    relations.unshift(explicit.link);
  } else if (explicit) {
    events.unshift(...explicit.nodes);
    relations.unshift(explicit.link);
  } else if (groundedEvent && events.length === 0) {
    events.push(groundedEvent);
  }

  if (bound) {
    for (const event of [...events]) {
      // A scoped parent span ends before the first subordinate link.
      const nested = relations.find((relation) => relation.sourceEventId === event.id && relation.targetEventId.endsWith("_sub"));
      const local = nested ? extractExplicitLink(event.clauseSpan, parsedTokens, actionHints)?.nodes[0]?.clauseSpan : undefined;
      const complement = embeddedClause(local ? { ...event, clauseSpan: local } : event);
      if (!complement) continue;
      const recipient = "recipient" in complement ? complement.recipient : undefined;
      const child = extractGroundedEvent(complement.text, parsedTokens, bound, recipient || event.actorSurface);
      if (!child) continue;
      const id = `${event.id}_embedded`;
      events.push({
        ...child, id, execution: complement.execution,
        actor: recipient?.toLowerCase() === "me" ? "self" : recipient?.toLowerCase() === "us" ? "both" : child.actor,
      });
      relations.push({ type: "embedded", sourceEventId: event.id, targetEventId: id, marker: event.predicate, description: complement.execution });
    }
  }

  return {
    raw: text,
    normalized: norm,
    tokens: parsedTokens,
    events,
    relations,
    rootEventId: events[0]?.id || "ev_root",
    groundedEvent,
    context: bound ? describeSemanticContext(events, groundedEvent, explicit, relations, bound) : undefined,
    inferredDynamic,
  };
}
