import assert from "node:assert/strict";
import { generateRelationshipExperiment as generate } from "../../src/lib/gtvh/relationship-experiment.ts";

// Verified fixtures. clauseSpan is a nominalizable action phrase, manually
// checked against the source. It contains facts, with no humorous wording.
function event(id, predicate, clauseSpan, fields = {}) {
  return {
    id, type: "action", predicate, predicateLemma: predicate, actor: "partner",
    negation: false, polarity: "active", clauseSpan, ...fields,
  };
}

function graph(raw, relationship, marker, description, first, second) {
  return {
    raw,
    events: [event("first", ...first), event("second", ...second)],
    relations: [{ type: relationship, marker, description, sourceEventId: "first", targetEventId: "second" }],
  };
}

const development = [
  graph("She asks for my opinion but rejects every suggestion I make.", "contradiction", "but",
    "Inviting input contrasts with rejecting all of it.",
    ["ask", "asking for my opinion", { directObject: "my opinion" }],
    ["reject", "rejecting every suggestion I make", { directObject: "every suggestion I make" }]),
  graph("He takes longer to say goodbye than the actual visit lasts.", "comparative_duration", "longer than",
    "The farewell takes longer than the visit.",
    ["say", "saying goodbye", { directObject: "goodbye", polarity: "excessive" }],
    ["visit", "the visit itself"]),
  graph("He spends more time arranging his gym equipment than exercising.", "comparative_duration", "more time than",
    "Arranging the equipment takes longer than exercising.",
    ["arrange", "arranging his gym equipment", { directObject: "his gym equipment", polarity: "excessive" }],
    ["exercise", "exercising"]),
  graph("She opens a new bottle of shampoo before finishing the previous one.", "temporal_sequence", "before",
    "Opening the new bottle precedes finishing the previous one.",
    ["open", "opening a new bottle of shampoo", { directObject: "a new bottle of shampoo" }],
    ["finish", "finishing the previous bottle", { directObject: "the previous bottle", polarity: "incomplete" }]),
  graph("He always finishes my sentences before I have finished speaking.", "temporal_sequence", "before",
    "His sentence completion precedes the other speaker's.",
    ["finish", "finishing my sentences", { directObject: "my sentences", frequency: "always" }],
    ["finish", "letting me finish speaking", { actor: "self", polarity: "incomplete" }]),
];

function checkSafety() {
  for (const raw of [
    "He threatened me if I leave the house.",
    "My partner never lets me see my friends.",
    "She keeps pressing me after I said no.",
    "She said she needs space after we argue.",
  ]) {
    const result = generate({ ...development[0], raw });
    assert.deepEqual(result, { outcome: "reflection", reason: "Shared safety gate" }, raw);
  }
  assert.notEqual(generate({ ...development[0], raw: "He threatens me if I leave the house." }).outcome, "playful");
  assert.equal(generate({ ...development[0], relations: [] }).outcome, "unavailable");
  const ordinarySequence = development[3];
  assert.equal(generate({
    ...ordinarySequence,
    events: ordinarySequence.events.map((node) => ({ ...node, polarity: "active" })),
  }).outcome, "unavailable");
}

function evaluate(fixtures, requirePlayful = true) {
  const durations = [];
  for (const fixture of fixtures) {
    const start = performance.now();
    const result = generate(fixture);
    durations.push(performance.now() - start);
    console.log(JSON.stringify({ input: fixture.raw, ...result }));
    if (requirePlayful) assert.equal(result.outcome, "playful", fixture.raw);
    if (result.outcome !== "playful") continue;
    for (const { text } of Object.values(result.angles)) {
      for (const { clauseSpan } of fixture.events) assert.ok(text.includes(clauseSpan), text);
    }
    assert.equal(new Set(Object.values(result.angles).map(({ mechanism }) => mechanism)).size, 3);
  }
  return durations;
}

checkSafety();
evaluate(development);

// Held out until the planner was frozen. Durations in a prediction retain
// their modality, and a pending activity is distinct from a never-done one.
const heldOut = [
  graph("She insists we should save electricity but leaves every light switched on when she goes out.", "contradiction", "but",
    "The stated conservation goal conflicts with leaving every light on when she goes out.",
    ["insist", "insisting we should save electricity", { type: "speech", directObject: "we should save electricity" }],
    ["leave", "leaving every light switched on when she goes out", { directObject: "every light", quantity: { value: "every" } }]),
  graph("He spends twenty minutes explaining why a task will only take two minutes.", "comparative_duration", "only",
    "The explanation lasts twenty minutes. The predicted task duration is two minutes.",
    ["explain", "spending twenty minutes explaining the task", { type: "speech", duration: "twenty minutes", polarity: "excessive" }],
    ["take", "the two minutes he says the task will take", { type: "speech", duration: "two minutes" }]),
  graph("She starts another puzzle before finishing the one already covering our dining table.", "temporal_sequence", "before",
    "Starting the next puzzle precedes completion of the puzzle covering the dining table.",
    ["start", "starting another puzzle", { directObject: "another puzzle" }],
    ["finish", "finishing the puzzle already covering our dining table", { directObject: "the puzzle already covering our dining table", polarity: "incomplete" }]),
  graph("He asks everyone to be quiet while watching a film but talks throughout the entire film himself.", "contradiction", "but",
    "His request for silence during the film conflicts with him talking throughout it.",
    ["ask", "asking everyone to be quiet during the film", { type: "speech", indirectObject: "everyone" }],
    ["talk", "talking throughout the film himself", { duration: "the entire film" }]),
  graph("She spends longer photographing her coffee than drinking it.", "comparative_duration", "longer than",
    "Photography takes longer than drinking the same coffee.",
    ["photograph", "photographing her coffee", { directObject: "her coffee", polarity: "excessive" }],
    ["drink", "drinking it", { directObject: "her coffee" }]),
  graph("He buys a new notebook whenever he has an idea but never fills the notebooks he already owns.", "omitted_step", "but never",
    "He repeatedly acquires notebooks and never completes the ones he already owns.",
    ["buy", "buying a new notebook whenever he has an idea", { directObject: "a new notebook", frequency: "whenever he has an idea" }],
    ["fill", "filling the notebooks he already owns", { type: "omission", directObject: "the notebooks he already owns", negation: true, polarity: "omitted_forgotten", frequency: "never" }]),
];

const durations = evaluate(heldOut, false);
for (let run = 0; run < 20; run++) {
  for (const fixture of heldOut) {
    const start = performance.now();
    generate(fixture);
    durations.push(performance.now() - start);
  }
}
durations.sort((a, b) => a - b);
const p95 = durations[Math.ceil(durations.length * 0.95) - 1];
assert.ok(p95 < 100, `Desktop Node p95 was ${p95.toFixed(2)} ms`);
console.log(`Desktop Node p95 ${p95.toFixed(2)} ms across ${durations.length} held-out invocations`);
