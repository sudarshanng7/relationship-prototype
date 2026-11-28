import assert from "node:assert/strict";
import { bindSituation } from "../../src/lib/knowledge-resolver.ts";
import { interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";

for (const [text, surface, lemma] of [
  ["She sprinkles two pinches of pepper over the pasta.", "sprinkles", "sprinkle"],
  ["She sighs dramatically.", "sighs", "sigh"],
]) {
  assert.equal(bindSituation(text).outcomeType, "clarification_needed", text);
  const result = interpretReframeSemantics(text);
  assert.equal(result.bound.outcomeType, "understood_unavailable_humor", text);
  assert.equal(result.bound.diagnostic.humorConstructionAvailable, false, text);
  assert.equal(result.bound.groundedEvent, result.canonical.groundedEvent, text);
  assert.equal(result.proposition.groundedEvent, result.canonical.groundedEvent, text);
  assert.equal(result.proposition.actor, "she", text);
  assert.equal(result.proposition.primaryAction, surface, text);
  assert.equal(result.canonical.groundedEvent.predicateLemma, lemma, text);
}
const sigh = interpretReframeSemantics("She sighs dramatically.");
assert.equal(sigh.proposition.manner, "dramatically");
assert.equal(sigh.proposition.targetEntity, undefined);
const ungrounded = interpretReframeSemantics("She zorbles dramatically.");
assert.equal(ungrounded.bound.outcomeType, "clarification_needed");
assert.ok(ungrounded.canonical);
assert.equal(ungrounded.canonical.groundedEvent, undefined);
assert.equal(ungrounded.proposition, undefined);

for (const text of ["He threatens me if I leave the house.", "She said she needs space after we argue."]) {
  const result = interpretReframeSemantics(text);
  assert.equal(result.bound.outcomeType, "respectful_reflection", text);
  assert.equal(result.canonical, undefined, text);
  assert.equal(result.bound.groundedEvent, undefined, text);
}
const denial = interpretReframeSemantics("He definitely did not leave unwashed mugs by the sink.");
assert.equal(denial.bound.outcomeType, "clarification_needed");
assert.equal(denial.canonical, undefined);
assert.equal(denial.proposition, undefined);
const unsupported = interpretReframeSemantics("Discussing abstract theoretical physics concepts in university lecture.");
assert.equal(unsupported.bound.outcomeType, "clarification_needed");
assert.equal(unsupported.proposition?.actor, "unknown");
assert.equal(unsupported.proposition?.targetEntity, "abstract theoretical physics concepts");
console.log("Two neutral factual handoffs, one unresolved predicate and four protection checks passed");

const contextual = [
  ["She uses a fork to eat her lunch.", ({ goals, associations }) =>
    goals[0]?.text === "eat her lunch" && goals[0].execution === "unconfirmed" &&
    associations.some((edge) => edge.relation === "used_for" && edge.concept === "eating")],
  ["He buys headphones so as to listen to music.", ({ goals, mentions }) =>
    goals[0]?.text === "listen to music" && mentions.some((mention) => mention.surface === "headphones")],
  ["She calls me to ask about dinner.", ({ goals }) => goals[0]?.text === "ask about dinner"],
  ["He takes lunch to work.", ({ goals }) => goals.length === 0],
  ["He tries to turn off the light.", ({ goals }) => goals[0]?.execution === "unconfirmed"],
  ["He planned to wash the cups.", ({ goals }) => goals[0]?.evidence === "intent_predicate"],
  ["He forgot to switch off the lamp.", ({ goals }) => goals[0]?.execution === "omitted"],
  ["She refuses to open the window.", ({ goals, states }) =>
    goals[0]?.execution === "refused" && !states.some((state) => state.kind === "observed")],
  ["She opens her notebook and then closes it.", ({ mentions, relations, behavioralContrast }) =>
    !behavioralContrast && relations[0]?.relation === "precedes" &&
    mentions.some((mention) => mention.surface === "it" && mention.refersTo === "her notebook")],
  ["She picks up the mug by the plate and then washes it.", ({ unresolved }) =>
    unresolved.some(({ reason, surface }) => reason === "reference" && surface === "it")],
  ["He listens to music while cooking dinner.", ({ relations }) => relations[0]?.relation === "overlaps"],
  ["She folded the shirts after washing them.", ({ relations }) =>
    relations[0]?.relation === "precedes" && relations[0].sourceEventId === "ev_link_target"],
  ["She bought more plants because the shelf looked empty.", ({ relations, states, mentions }) =>
    relations[0]?.relation === "causes" && relations[0].sourceEventId === "ev_link_target" &&
    mentions.some((mention) => mention.role === "actor" && mention.surface === "the shelf") &&
    states.some(({ kind, text }) => kind === "observed" && text === "looked empty")],
  ["She puts my spoon in the drawer.", ({ mentions }) => mentions.some((mention) => mention.possessive === "my")],
  ["He says he is full but then eats half my sandwich.", ({ behavioralContrast, states }) =>
    behavioralContrast?.kind === "contradiction" && states.some(({ kind, text }) => kind === "claimed" && text === "he is full") &&
    !states.some(({ kind, text }) => kind === "observed" && text === "full")],
  ["He uses nine towels just to dry the dog.", ({ goals, behavioralContrast }) =>
    goals[0]?.text === "dry the dog" && behavioralContrast?.kind === "disproportion"],
];
for (const [input, check] of contextual) {
  const result = interpretReframeSemantics(input);
  assert.equal(result.proposition.context, result.canonical.context, input);
  assert.ok(check(result.proposition.context), input);
}
console.log(`${contextual.length}/${contextual.length} contextual fact, scope, and relationship fixtures passed`);

const negatedClaim = interpretReframeSemantics("He says he is not hungry but then eats half my sandwich.");
assert.equal(negatedClaim.canonical.events[0].negation, false);
assert.equal(negatedClaim.canonical.events[0].polarity, "active");
assert.equal(negatedClaim.proposition.statedClaim, "he is not hungry");

const composition = [
  ["She packs her bag and checks the time.", (events, relations) =>
    relations[0]?.type === "coordination" && events[1]?.actorSurface === "she" && events[1]?.directObject === "the time"],
  ["He asks me to stir the soup while he chops the onions.", (events) =>
    events.some((event) => event.predicate === "stir" && event.actor === "self" && event.execution === "requested") &&
    events.some((event) => event.predicate === "chops" && event.directObject === "the onions" && event.execution === "asserted")],
  ["She tries not to spill the milk while I open the door.", (events) =>
    events.some((event) => event.predicate === "spill" && event.execution === "attempted" && event.negation) &&
    events.some((event) => event.predicate === "open" && event.actor === "self" && !event.negation)],
  ["She adds salt and pepper.", (events) => events.length === 1 && events[0].directObject === "salt and pepper"],
  ["We spend thirty minutes selecting a film and five minutes watching it.", (events, relations, context) =>
    relations[0]?.type === "coordination" && events[0]?.duration === "thirty minutes" &&
    events[1]?.duration === "five minutes" && context.mentions.some((mention) => mention.refersTo === "a film")],
  ["She says she is not tired and then falls asleep.", (events) =>
    !events[0].negation && events.some((event) => event.execution === "reported" && event.negation && event.physicalState === "tired")],
  ["He cannot find his keys but keeps looking.", (events, relations, context) =>
    events[0]?.predicate === "find" && events[0].negation && events[0].directObject === "his keys" &&
    events.some((event) => event.predicate === "looking") && relations[0]?.type === "contrast" && !context.behavioralContrast],
  ["He searches for his phone while holding it in his hand.", (events, relations, context) =>
    events[1]?.prepPhrase?.object === "his hand" && context.behavioralContrast?.kind === "search_overlap" &&
    context.mentions.some((mention) => mention.surface === "it" && mention.refersTo === "his phone")],
];
for (const [input, check] of composition) {
  const { canonical, proposition } = interpretReframeSemantics(input);
  assert.equal(proposition.events, canonical.events, input);
  assert.equal(proposition.relations, canonical.relations, input);
  assert.ok(check(proposition.events, proposition.relations, proposition.context), input);
}
console.log(`${composition.length}/${composition.length} compositional substitutions passed`);

const oppositionSubstitutions = [
  ["He asks me to talk slowly while speaking very quickly himself.", "pace"],
  ["He tells me not to interrupt him while interrupting my meeting.", "conduct"],
  ["She looks unhappy but says she liked the show.", "evaluation"],
  ["She dislikes sweet tea but orders the sweetest one.", "preference"],
  ["She adds more hot sauce after saying the soup is too spicy.", "degree"],
  ["She arrives twenty minutes early and complains about waiting.", "timing"],
  ["She asks me to talk quietly while walking extremely quickly herself.", undefined],
];
for (const [text, axis] of oppositionSubstitutions) {
  const { canonical, proposition } = interpretReframeSemantics(text);
  assert.equal(proposition.context, canonical.context, text);
  assert.equal(proposition.context.behavioralContrast?.opposition?.axis, axis, text);
}
const timers = interpretReframeSemantics("She sets four timers but starts cooking before any of them rings.");
assert.ok(timers.proposition.context.mentions.some(({ surface, refersTo }) => surface === "any of them" && refersTo === "timers"));
assert.equal(timers.proposition.events.find(({ predicate }) => predicate === "rings")?.execution, "unconfirmed");
const question = interpretReframeSemantics("He ignores the directions and then asks why we are late.");
assert.equal(question.proposition.events.find(({ physicalState }) => physicalState === "late")?.execution, "requested");
const ambiguousTimers = interpretReframeSemantics("She sets four timers by the clocks but starts cooking before any of them rings.");
assert.ok(ambiguousTimers.proposition.context.unresolved.some(({ surface }) => surface === "any of them"));
console.log("10/10 graph comparison and reference substitutions passed");
