import assert from "node:assert/strict";
import { FROZEN_INDEPENDENT_EVALUATION_DATASET as frozen } from "../../knowledge/mvp-coverage/frozen_independent_evaluation_dataset.js";
import { generateLighterAnglesHybrid } from "../../src/lib/reframe-generator.ts";

// One independently authored case per category. Select before reviewing outputs.
// Expand submitted fragments into sentences without changing the situation facts.
const sample = [
  [2, "My partner"], [8, "My partner"], [14, "My partner is"],
  [19, "My partner"], [20, "My partner"], [24, "My partner"],
  [26, "My partner"], [29, "My partner is"], [33, "My partner"],
  [37, "My partner"], [38, "My partner"], [41, "My partner"],
  [42, "My partner is"], [45, "My partner"], [46, "My partner"],
  [49, "My partner is"], [51, "My partner is"], [52, "My partner is"],
  [55, "My partner is"], [57, "My partner is"], [58, "My partner"],
  [60, "My partner"], [62, "My partner"], [64, ""],
];
// Disjoint from the original Gate A development cases. The wording comes
// from the independently authored frozen source, with the same sentence cleanup.
const holdout = [
  [5, ""], [9, ""], [12, ""], [15, ""], [22, ""], [23, ""],
  [27, ""], [31, ""], [32, ""], [36, ""], [39, ""], [40, ""],
  [43, ""], [44, ""], [47, ""], [48, "is"], [50, "is"], [53, ""],
  [54, ""], [56, "is"], [59, "is"], [61, ""], [63, ""], [65, "is"],
].map(([id, auxiliary]) => [id, auxiliary ? "My partner is" : "My partner"]);
assert.ok(holdout.every(([id]) => !sample.some(([developmentId]) => developmentId === id)));
const cases = (process.argv.includes("--holdout") ? holdout : sample).map(([id, prefix]) => {
  const item = frozen[id - 1];
  const clause = prefix ? item.input[0].toLowerCase() + item.input.slice(1) : item.input;
  return { ...item, input: [prefix, clause].filter(Boolean).join(" ") + "." };
});
assert.equal(new Set(cases.map(({ cat }) => cat)).size, 24);
let networkCalls = 0;
const client = { functions: { invoke: () => { networkCalls++; throw new Error("Unexpected inference request"); } } };
const timings = [];
for (const { cat, familyId, input } of cases) {
  const start = performance.now();
  const result = await generateLighterAnglesHybrid(client, { text: input, mode: "hybrid" });
  timings.push(performance.now() - start);
  console.log(JSON.stringify({
    cat, familyId, input, outcome: result.outcome.type,
    path: result.provenance?.constructionIds,
    angles: Object.values(result.angles).map(({ text }) => text),
  }));
}
timings.sort((a, b) => a - b);
const p95 = timings[Math.ceil(0.95 * timings.length) - 1];
assert.equal(networkCalls, 0);
assert.ok(p95 < 100, `Desktop Node p95 ${p95.toFixed(2)} ms`);
console.log(JSON.stringify({ total: cases.length, networkCalls, desktopNodeP95Ms: p95 }));
