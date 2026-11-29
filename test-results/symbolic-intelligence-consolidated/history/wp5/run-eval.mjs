import fs from "node:fs";
import "./knowledge-override.mjs";
import "./reference-guard-loader.mjs";

const { runUnified } = await import("./engine.mjs");
const { interpretReframeSemantics } = await import("../../src/lib/reframe-generator.ts");
const suite = JSON.parse(fs.readFileSync(new URL("./frozen/cases.json", import.meta.url), "utf8"));
const rows = suite.items.map((item) => {
  const semantics = interpretReframeSemantics(item.raw);
  const verified = { raw: item.raw, events: item.events, relations: item.relations };
  const result = runUnified(item.raw, verified);
  return {
    id: item.id,
    eligible: item.eligible,
    expectedContrast: item.expectedContrast,
    associations: semantics?.canonical?.context?.associations ?? [],
    gate: result.gate,
    stop: result.stop,
    candidates: result.candidates,
    enhanced: result.enhanced,
    sharedCandidates: result.sharedCandidates,
    sourceResults: result.sourceResults,
  };
});
const positive = rows.filter((row) => row.eligible);
const controls = rows.filter((row) => !row.eligible);
const metrics = {
  arm: process.env.PG_WP5_ARM,
  n: rows.length,
  positiveN: positive.length,
  controlN: controls.length,
  candidateDistribution: [0, 1, 2, 3].map((n) => rows.filter((row) => row.candidates.length === n).length),
  positiveWithCandidate: positive.filter((row) => row.candidates.length).length,
  controlsWithCandidate: controls.filter((row) => row.candidates.length).length,
  positiveWithAssociation: positive.filter((row) => row.associations.length).length,
  positiveWithPlan: positive.filter((row) => row.enhanced?.planned?.length).length,
  cbcgCandidates: rows.flatMap((row) => row.candidates).filter((c) => c.source === "CBCG").length,
  gtvhCandidates: rows.flatMap((row) => row.candidates).filter((c) => c.source === "GTVH").length,
};
const out = process.env.PG_WP5_OUTPUT ?? `./${metrics.arm}.json`;
fs.writeFileSync(new URL(out, import.meta.url), `${JSON.stringify(rows, null, 2)}\n`);
console.log(JSON.stringify(metrics));
