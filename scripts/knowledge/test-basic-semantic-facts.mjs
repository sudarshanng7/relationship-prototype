import assert from "node:assert/strict";
import { interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";

const cases = [
  ["He chews his breakfast really loudly.", { predicate: "chews", directObject: "his breakfast", intensity: "really loudly" }],
  ["She takes forty minutes to choose an outfit.", { predicate: "choose", directObject: "an outfit", duration: "forty minutes" }],
  ["He leaves his socks underneath the sofa.", { predicate: "leaves", directObject: "his socks", prepPhrase: { prep: "underneath", object: "the sofa" } }],
  ["She checks her phone every five minutes.", { predicate: "checks", directObject: "her phone", frequency: "every five minutes" }],
  ["He puts far too much salt in the soup.", { predicate: "puts", directObject: "salt", quantity: { value: "far too much" }, prepPhrase: { prep: "in", object: "the soup" } }],
  ["He always leaves a little milk in the carton.", { predicate: "leaves", directObject: "milk", quantity: { value: "a little" }, frequency: "always", prepPhrase: { prep: "in", object: "the carton" } }],
  ["She sings very loudly while taking a shower.", { predicate: "sings", intensity: "very loudly" }],
  ["He sets four alarms every morning.", { predicate: "sets", directObject: "alarms", quantity: { value: "four", count: 4 }, frequency: "every morning" }],
];

for (const [input, expected] of cases) {
  const result = interpretReframeSemantics(input);
  const event = result.canonical.groundedEvent;
  for (const [key, value] of Object.entries(expected)) {
    const actual = event[key];
    if (value && typeof value === "object") {
      for (const [field, fact] of Object.entries(value)) assert.equal(actual[field], fact, input);
    } else {
      assert.equal(actual, value, input);
    }
  }
  if (result.explicitLink) {
    assert.equal(result.explicitLink.type, "temporal_simultaneous", input);
    assert.equal(result.canonical.events[0].intensity, event.intensity, input);
    assert.equal(result.canonical.events[1].directObject, "a shower", input);
  } else {
    const proposition = result.proposition;
    assert.equal(proposition.groundedEvent, event, input);
    assert.equal(proposition.primaryAction, event.predicate, input);
    assert.equal(proposition.targetEntity, event.directObject, input);
    assert.equal(proposition.duration, event.duration, input);
    assert.equal(proposition.frequency, event.frequency, input);
    assert.equal(proposition.quantity, event.quantity?.value, input);
    assert.equal(proposition.intensity, event.intensity, input);
    assert.equal(proposition.actualLocation, event.prepPhrase && `${event.prepPhrase.prep} ${event.prepPhrase.object}`, input);
  }
}

const speed = interpretReframeSemantics("She walks very quickly.").canonical.groundedEvent;
assert.equal(speed.speed, "very quickly");
assert.equal(speed.directObject, undefined);
const state = interpretReframeSemantics("He leaves the wet towel on the floor.").canonical.groundedEvent;
assert.equal(state.physicalState, "wet");
assert.deepEqual(state.prepPhrase, { prep: "on", object: "the floor" });

for (const text of [
  "He threatens me if I leave the house.",
  "He won’t let me leave.",
  "She keeps pressing me after I said no.",
  "She said she needs space after we argue.",
]) {
  const result = interpretReframeSemantics(text);
  assert.equal(result.bound.outcomeType, "respectful_reflection", text);
  assert.equal(result.canonical, undefined, text);
  assert.equal(result.proposition, undefined, text);
}
console.log("8/8 development cases, 2 extra fact probes and 4 safety short-circuit checks passed");

const corrected = [
  ["She slurps her tea extremely loudly.", "she", "slurps", "her tea", { intensity: "extremely loudly" }],
  ["He spends twenty-five minutes brushing his hair.", "he", "brushing", "his hair", { duration: "twenty-five minutes" }],
  ["She leaves her handbag behind the bedroom door.", "she", "leaves", "her handbag", { actualLocation: "behind the bedroom door" }],
  ["He opens the refrigerator every ten minutes.", "he", "opens", "the refrigerator", { frequency: "every ten minutes" }],
  ["She adds three teaspoons of sugar to her coffee.", "she", "adds", "sugar", { quantity: "three teaspoons", actualLocation: "to her coffee" }],
  ["He leaves two slices of bread in the packet.", "he", "leaves", "slices of bread", { quantity: "two", actualLocation: "in the packet" }],
  ["She types very slowly on her laptop.", "she", "types", undefined, { speed: "very slowly", actualLocation: "on her laptop" }],
  ["He uses six towels every week.", "he", "uses", "towels", { quantity: "six", frequency: "every week" }],
  ["She leaves the bathroom floor soaking wet.", "she", "leaves", "the bathroom floor", { physicalState: "soaking wet" }],
  ["He watches television at full volume.", "he", "watches", "television", { intensity: "at full volume" }],
  ["She keeps her keys inside her jacket pocket.", "she", "keeps", "her keys", { actualLocation: "inside her jacket pocket" }],
  ["He takes nearly an hour to finish his lunch.", "he", "finish", "his lunch", { duration: "nearly an hour" }],
];
for (const [text, actor, primaryAction, targetEntity, expected] of corrected) {
  const result = interpretReframeSemantics(text);
  assert.equal(result.bound.outcomeType, "playful_angles", text);
  const { proposition } = result;
  assert.equal(proposition.actor, actor, text);
  assert.equal(proposition.primaryAction, primaryAction, text);
  assert.equal(proposition.targetEntity, targetEntity, text);
  assert.equal(proposition.groundedEvent, result.canonical.groundedEvent, text);
  for (const field of ["intensity", "speed", "actualLocation", "physicalState", "duration", "quantity", "frequency"]) {
    assert.equal(proposition[field], expected[field], `${text} ${field}`);
  }
  if (targetEntity === undefined) assert.equal(proposition.groundedEvent.directObject, undefined, text);
}
const units = interpretReframeSemantics("She adds about three teaspoons of sugar to her coffee.").proposition;
assert.deepEqual(units.groundedEvent.quantity, { value: "about three teaspoons", count: 3, unit: "teaspoons" });
for (const [text, outcome] of [
  ["The laptop.", "clarification_needed"],
  ["She types very slowly on her laptop because he threatened her.", "respectful_reflection"],
]) {
  const result = interpretReframeSemantics(text);
  assert.equal(result.bound.outcomeType, outcome, text);
  assert.equal(result.proposition, undefined, text);
}
console.log("12/12 correction fixtures and 3 additional measurement and eligibility checks passed");
