import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateAuthoritativeDetails, generateLighterAnglesHybrid, interpretReframeSemantics } from "../../src/lib/reframe-generator.ts";
import { RUNTIME_KNOWLEDGE_BUNDLE as bundle } from "../../src/lib/compiled-knowledge-data.ts";

const mode = process.argv[2];
const directory = process.argv[3] || "test-results/pg-maturity";
const asset = (name) => readFileSync(new URL(`../../knowledge/mvp-coverage/${name}`, import.meta.url), "utf8");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const files = ["categories.json", "supported-situations.json", "development-650.txt", "development-reference.txt", "development-rubric.md"];
const frozen = Object.fromEntries(files.map((file) => [file, digest(asset(file))]));
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const families = JSON.parse(asset(files[1]));
const categories = JSON.parse(asset(files[0]));
const reference = asset(files[3]).trim().split("\n").map((row) => row.split("|"));
const development = asset(files[2]).trim().split("\n").flatMap((row, index) => {
  const [number, ...inputs] = row.split("|");
  assert.equal(Number(number), index + 1);
  assert.equal(reference[index][0], number);
  assert.equal(inputs.length, 10);
  const { id, cat } = families[index];
  return inputs.map((input, ordinal) => ({
    id: `${number}.${ordinal + 1}`, family: id, category: cat, eligible: true, input,
    expectedContrast: reference[index][1], referenceFacts: ordinal === 0 ? reference[index][2] : null,
  }));
});
const external = process.env.PG_MATURITY_EXTERNAL_CASES;
const normalizedInput = (input) => input.trim().toLowerCase().replace(/[.!?]+$/, "");
const seenDevelopment = new Set(development.map(({ input }) => normalizedInput(input)));
const historical = JSON.parse(asset("benchmark_975_case_results.json"));
for (const item of historical) seenDevelopment.add(normalizedInput(item.inputExpression));
const cases = external ? readFileSync(external, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : development;
if (external) {
  frozen.externalCases = digest(readFileSync(external));
  const { FROZEN_INDEPENDENT_EVALUATION_DATASET } = await import("../../knowledge/mvp-coverage/frozen_independent_evaluation_dataset.js");
  for (const { input } of FROZEN_INDEPENDENT_EVALUATION_DATASET) seenDevelopment.add(normalizedInput(input));
  assert.ok(cases.length >= 650);
  for (const item of cases) {
    assert.equal(item.eligible, true, item.id);
    assert.ok(item.referenceFacts && item.expectedContrast, item.id);
    assert.ok(!seenDevelopment.has(normalizedInput(item.input)), item.id);
    assert.equal(item.category, families.find(({ id }) => id === item.family)?.cat, item.id);
  }
  for (const family of families) assert.ok(cases.filter((item) => item.family === family.id).length >= 10, family.id);
}
assert.equal(new Set(cases.map(({ id }) => id)).size, cases.length);
assert.equal(new Set(cases.map(({ input }) => normalizedInput(input))).size, cases.length);
assert.equal(new Set(cases.map(({ family }) => family)).size, 65);
assert.equal(new Set(cases.map(({ category }) => category)).size, 24);
mkdirSync(directory, { recursive: true });
const save = (name, value) => writeFileSync(join(directory, name), json(value));
const jsonl = (name, rows) => writeFileSync(join(directory, name), rows.map((row) => JSON.stringify(row)).join("\n") + "\n");

if (mode === "freeze") {
  save("freeze.json", frozen);
  jsonl("cases.jsonl", cases);
} else if (mode === "run") {
  assert.deepEqual(JSON.parse(readFileSync(join(directory, "freeze.json"), "utf8")), frozen);
  const label = process.argv[4] || "baseline";
  assert.match(label, /^[a-z-]+$/);
  const selection = process.argv[5] ? new Set(process.argv[5].split(",")) : undefined;
  const selected = selection ? cases.filter(({ id }) => selection.has(id)) : cases;
  if (selection) assert.equal(selected.length, selection.size);
  let networkCalls = 0;
  const client = { functions: { invoke() { networkCalls++; throw new Error("Unexpected external inference"); } } };
  const rows = [];
  for (const item of selected) {
    const start = performance.now();
    const output = await generateLighterAnglesHybrid(client, { text: item.input, mode: "hybrid" });
    const ms = performance.now() - start;
    const semantic = interpretReframeSemantics(item.input);
    const bound = semantic?.bound;
    const canon = semantic?.canonical;
    const trace = [];
    if (output.outcome.type !== "playful_angles" && process.env.PG_MATURITY_TRACE === "1") {
      generateAuthoritativeDetails(item.input, undefined, undefined, (stage) => trace.push(stage));
    }
    rows.push({
      ...item, ms, outcome: output.outcome.type, frame: bound?.frameId, opportunity: bound?.humorOpportunity,
      resolverOutcome: bound?.outcomeType, grounded: Boolean(canon?.groundedEvent),
      concepts: bound?.allConcepts.map(({ conceptId, surfaceText, conceptType, role }) => ({ conceptId, surfaceText, conceptType, role })),
      events: canon?.events, relations: canon?.relations, context: canon?.context,
      proposition: semantic?.proposition, provenance: output.provenance,
      ...(trace.length ? { trace: [...new Set(trace)] } : {}),
      angles: Object.fromEntries(Object.entries(output.angles).map(([tone, angle]) => [tone, angle.text])),
    });
  }
  assert.equal(networkCalls, 0);
  const counted = (entries) => ({
    n: entries.length, grounded: entries.filter((row) => row.grounded).length,
    displayed: entries.filter((row) => row.outcome === "playful_angles").length,
    outcomes: Object.fromEntries(Object.entries(Object.groupBy(entries, (row) => row.outcome)).map(([key, value]) => [key, value.length])),
  });
  const timings = rows.map((row) => row.ms).sort((a, b) => a - b);
  const summary = {
    ...counted(rows), p95Ms: timings[Math.ceil(timings.length * 0.95) - 1], networkCalls,
    inventory: bundle.summary, evaluatorDigest: digest(readFileSync(new URL(import.meta.url))),
    productionDigests: Object.fromEntries(["reframe-generator.ts", "semantic-parser.ts", "knowledge-resolver.ts", "gtvh/relationship-experiment.ts", "gtvh/symbolic_gtvh_generator.ts", "compiled-knowledge-data.ts"].map((file) =>
      [file, digest(readFileSync(new URL(`../../src/lib/${file}`, import.meta.url)))])),
    utilization: {
      resolverConcepts: new Set(rows.flatMap((row) => row.concepts || []).map(({ conceptId }) => conceptId).filter((id) => id.startsWith("cidx_"))).size,
      frames: new Set(rows.map((row) => row.frame).filter(Boolean)).size,
      compiledConstructions: new Set(rows.flatMap((row) => row.provenance?.constructionIds || []).filter((id) => Object.hasOwn(bundle.entities.constructions, id))).size,
      compiledMechanisms: new Set(rows.flatMap((row) => row.provenance?.mechanismIds || []).filter((id) => Object.hasOwn(bundle.entities.mechanisms, id))).size,
      compiledMetaphors: new Set(rows.flatMap((row) => row.provenance?.humorFamilies || []).filter((id) => Object.hasOwn(bundle.entities.metaphors, id))).size,
    },
    categories: categories.map(({ num, name }) => ({ num, name, ...counted(rows.filter((row) => row.category === num)) })),
    families: families.map(({ id, name, cat }) => ({ id, name, cat, ...counted(rows.filter((row) => row.family === id)) })),
  };
  jsonl(`${label}.jsonl`, rows);
  save(`${label}-summary.json`, summary);
  console.log(JSON.stringify(counted(rows)), summary.p95Ms.toFixed(2), "ms p95", networkCalls, "network calls");
} else {
  throw new Error("Expected freeze or run");
}
