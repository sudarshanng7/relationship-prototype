import assert from "node:assert/strict";
import { interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";

const fixtures = [
  ["He gulps his water unusually quickly.", { directObject: "his water", speed: "unusually quickly" }],
  ["She checks her phone very carefully.", { directObject: "her phone", manner: "very carefully" }],
  ["He listens to music at maximum volume.", { directObject: undefined, intensity: "at maximum volume", prepPhrase: { prep: "to", object: "music" }, prepRole: "complement" }],
  ["She pours half a litre of milk into the bowl.", { directObject: "milk", quantity: { value: "half a litre", count: 0.5, unit: "litre" }, prepRole: "destination" }],
  ["He adds about two and a half tablespoons of sugar to his tea.", { directObject: "sugar", quantity: { value: "about two and a half tablespoons", count: 2.5, unit: "tablespoons" }, prepRole: "destination" }],
  ["She adds 1.5 cups of water to the soup.", { directObject: "water", quantity: { value: "1.5 cups", count: 1.5, unit: "cups" } }],
  ["She spends an hour and a half doing her makeup.", { directObject: "her makeup", duration: "an hour and a half", embeddedActivity: { carrier: "spends", predicate: "doing", directObject: "her makeup" } }],
  ["He spends roughly one hour and twenty minutes ironing his shirt.", { directObject: "his shirt", duration: "roughly one hour and twenty minutes", embeddedActivity: { carrier: "spends", predicate: "ironing", directObject: "his shirt" } }],
  ["He checks his phone every two and a half hours.", { directObject: "his phone", frequency: "every two and a half hours" }],
  ["She leaves the kitchen counter sticky.", { directObject: "the kitchen counter", physicalState: "sticky" }],
  ["He leaves the bottle completely empty.", { directObject: "the bottle", physicalState: "completely empty" }],
  ["She wipes the counter using a sponge.", { directObject: "the counter", prepPhrase: { prep: "using", object: "a sponge" }, prepRole: "instrument" }],
  ["She starts folding the towel.", { directObject: undefined, embeddedActivity: { carrier: "starts", predicate: "folding", directObject: "the towel" } }],
  ["He sneezes extremely loudly.", { directObject: undefined, intensity: "extremely loudly" }],
  ["He wears a tie with his shirt.", { directObject: "a tie", prepRole: "complement", prepPhrase: { prep: "with", object: "his shirt" } }],
];

for (const [text, fields] of fixtures) {
  const result = interpretReframeSemantics(text);
  const event = result.canonical?.groundedEvent;
  assert.ok(event, text);
  for (const [key, value] of Object.entries(fields)) assert.deepEqual(event[key], value, `${text} ${key}`);
  const proposition = result.proposition;
  assert.equal(proposition.groundedEvent, event, text);
  assert.equal(proposition.targetEntity, event.directObject, text);
  assert.equal(proposition.manner, event.manner, text);
  assert.equal(proposition.prepositionRole, event.prepRole, text);
  if (event.prepRole === "complement" || event.prepRole === "instrument") {
    assert.equal(proposition.actualLocation, undefined, text);
  }
}
console.log(`${fixtures.length}/${fixtures.length} grammar substitutions passed`);
