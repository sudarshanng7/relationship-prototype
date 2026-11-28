import assert from "node:assert/strict";
import { interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";
import { getIndexedPredicateCandidates, isCanonicalActionWord } from "../../src/lib/semantic-parser.ts";

const checks = [
  ["He gulps his water unusually quickly.", "gulps", "gulp", 1],
  ["He sneezes extremely loudly.", "sneezes", "sneeze", 1],
  ["She wears three different outfits every day.", "wears", "wear", 1],
  ["She takes roughly twenty minutes to tie her shoelaces.", "tie", "tie", 2],
  ["She takes ten minutes to fold the towel.", "fold", "fold", 4],
  ["She irons her shirt very slowly.", "irons", "iron", 1],
];

for (const [text, surface, lemma, count] of checks) {
  assert.equal(isCanonicalActionWord(surface), false, surface);
  const result = interpretReframeSemantics(text);
  const event = result.canonical.groundedEvent;
  assert.equal(event.predicate, surface, text);
  assert.equal(event.predicateLemma, lemma, text);
  assert.equal(event.predicateEvidence.length, count, text);
  assert.deepEqual(event.predicateEvidence, getIndexedPredicateCandidates(surface), text);
  assert.equal(result.proposition.primaryAction, surface, text);
  assert.equal(result.proposition.groundedEvent, event, text);
  console.log(`${surface} → ${lemma} (${count} indexed candidates)`);
}

assert.equal(interpretReframeSemantics(checks[1][0]).canonical.groundedEvent.directObject, undefined);
assert.equal(interpretReframeSemantics("The iron on the chair.").canonical?.groundedEvent, undefined);
assert.equal(interpretReframeSemantics("She irons her shirt because he threatened her.").canonical, undefined);
// An indexed alias can establish action evidence without substituting an
// unverified meaning for the user's verb.
assert.equal(interpretReframeSemantics("She checks her watch every minute.").canonical.groundedEvent.predicateLemma, "check");

const phrasal = interpretReframeSemantics("She logs out of her account every five minutes.").proposition;
assert.equal(phrasal.primaryAction, "logs out");
assert.equal(phrasal.groundedEvent.predicateLemma, "log out");
assert.equal(phrasal.targetEntity, undefined);
assert.deepEqual(phrasal.prepositionalComplement, { prep: "of", object: "her account" });
assert.equal(phrasal.frequency, "every five minutes");
assert.equal(interpretReframeSemantics("She hiccupped repeatedly.").canonical.groundedEvent.predicateLemma, "hiccup");
const linked = interpretReframeSemantics("She stacks five magazines instead of filing them.").proposition;
assert.equal(linked.targetEntity, "magazines");
assert.equal(linked.quantity, "five");
assert.equal(linked.relatedEvent.predicate, "filing");
assert.equal(linked.eventRelationship.marker, "instead of");
