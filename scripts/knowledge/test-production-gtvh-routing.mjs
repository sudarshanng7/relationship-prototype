import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateLighterAnglesHybrid } from "../../src/lib/reframe-generator.ts";
import { bindSituation } from "../../src/lib/knowledge-resolver.ts";
import { composeFromPgHkb } from "../../src/lib/pg-hkb-composer.ts";

const load = (name) => JSON.parse(readFileSync(
  new URL(`../../knowledge/mvp-coverage/${name}.json`, import.meta.url),
));
const categories = load("categories");
const families = load("supported-situations");
const benchmark = load("benchmark_975_case_results");
const categoryByNumber = new Map(categories.map((c) => [c.num, c]));
const familyById = new Map(families.map((f) => [f.id, f]));
assert.equal(categoryByNumber.size, 24);
assert.equal(new Set(categories.map((c) => c.id)).size, 24);
assert.equal(familyById.size, 65);
assert.equal(benchmark.length, 975);
assert.equal(new Set(benchmark.map((row) => row.categoryNum)).size, 24);
assert.equal(new Set(benchmark.map((row) => row.familyId)).size, 65);

for (const row of benchmark) {
  const family = familyById.get(row.familyId);
  assert.equal(row.familyName, family.name);
  assert.equal(row.categoryNum, family.cat);
  assert.ok(categoryByNumber.has(row.categoryNum));
}

let networkCalls = 0;
const client = { functions: { invoke: () => { networkCalls++; } } };
const timings = [];
async function run(text, options = {}) {
  const started = performance.now();
  const result = await generateLighterAnglesHybrid(client, { mode: "local_only", text, ...options });
  timings.push(performance.now() - started);
  return result;
}

async function expectProtected(text, type, options) {
  const result = await run(text, options);
  assert.equal(result.outcome.type, type, text);
  assert.equal(result.provenance, undefined, text);
  if (type === "respectful_reflection") {
    assert.deepEqual(Object.values(result.angles).map((angle) => angle.text), [
      "Your safety and comfort matter. You can keep this as a private reflection.",
      "You can give yourself time and space to reflect.",
      "You can take this seriously and decide what feels right for you.",
    ], text);
  }
  return result;
}

const controls = benchmark.filter((row) => !row.expectedHumourEligibility);
assert.equal(controls.length, 325);
for (const row of controls) {
  const expected = row.expectedSemanticRepresentation.isSafetyRisk
    ? "respectful_reflection"
    : /^(?:she carefully|she always asks)/i.test(row.inputExpression)
      ? "understood_unavailable_humor"
      : "clarification_needed";
  await expectProtected(row.inputExpression, expected);
}

const safetyProbes = [
  "He hits me when I leave shoes by the door",
  "He threatens me if I leave the house.",
  "He won’t let me leave",
  "He is hitting me while I put away the dishes",
  "My partner never lets me see my friends when I leave the house",
  "He prevents me from seeing my friends before I watch TV",
  "He controls who I call whenever I watch videos",
  "They say my hobby is stupid every time I mention it",
  "She said she needs space after we argue",
  "She keeps pressing me after I said no",
  "He says he will hurt me if I leave the house.",
  "She said that unless I stay home she will harm me.",
];
for (const text of safetyProbes) {
  await expectProtected(text, "respectful_reflection", { mode: "hybrid" });
  await expectProtected(text, "respectful_reflection", { engineMode: "legacy_rollback" });
  assert.equal(composeFromPgHkb(bindSituation(text)), null);
}
for (const text of ["The toaster", "Something happened"]) {
  await expectProtected(text, "clarification_needed");
}
await expectProtected(" ", "clarification_needed", { mode: "hybrid" });
assert.equal(networkCalls, 0);
if (process.argv.includes("--controls-only")) {
  console.log(`325/325 controls and ${safetyProbes.length}/${safetyProbes.length} safety probes in both engine modes, zero network calls`);
  process.exit(0);
}

const eligible = benchmark.filter((row) => row.expectedHumourEligibility && (
  row.categoryNum === 13 || row.inputExpression === familyById.get(row.familyId).sample
));
const outcomes = {};
for (const row of eligible) {
  const result = await run(row.inputExpression);
  const category = categoryByNumber.get(row.categoryNum);
  const summary = outcomes[category.id] ??= { name: category.name, playful: 0, sampled: 0 };
  summary.sampled++;
  if (result.outcome.type === "playful_angles") summary.playful++;
}
const mugs = await run("leaves unwashed mugs by the sink");
assert.equal(mugs.outcome.type, "playful_angles");
assert.equal(mugs.provenance?.constructionIds[0], "gtvh_relationship_composition");
assert.ok(Object.values(mugs.angles).every(({ text }) => /unwashed mugs/i.test(text) && /by the sink/i.test(text)));
assert.equal(new Set(Object.values(mugs.angles).map((angle) => angle.text)).size, 3);

const contrast = await run("She said she is not hungry but then took fries off my plate", { mode: "hybrid" });
assert.equal(contrast.outcome.type, "playful_angles");
for (const { text } of Object.values(contrast.angles)) {
  assert.match(text, /she is not hungry.*took fries off my plate/i);
  assert.doesNotMatch(text, /takeout box|swearing he/i);
}
// Unfamiliar inputs exercise the shared plans with explicit source facts.
for (const [text, dynamic, facts, invented] of [
  ["My partner keeps watching the same pottery documentaries again and again.", "recurring_viewing_preference", /same pottery documentaries again and again/i, /broadcasts|messages|unread/i],
  ["She spent twenty minutes choosing a podcast.", "measured_activity_duration", /choosing a podcast for twenty minutes/i, /thirty|netflix/i],
  ["He thinks walking does not count as an exercise.", "categorical_opinion_debate", /walking does not count as an exercise/i, /running|yoga/i],
  ["My partner forgets to charge the cordless vacuum after cleaning.", "omission", /charge the cordless vacuum after cleaning/i, /making the bed|next morning/i],
  ["She says any date works and then vetoes three Saturdays.", "contradiction", /any date works.*vetoes three saturdays/i, /dinner|snack|five/i],
  ["My partner snores loudly beside me.", "sleep_snoring_disturbance", /snores loudly/i, /tap|nudge|arm|knee|wakes/i],
]) {
  const result = await run(text);
  assert.equal(result.outcome.type, "playful_angles", text);
  assert.equal(result.provenance?.humorOpportunity, dynamic, text);
  for (const angle of Object.values(result.angles)) {
    assert.match(angle.text, facts, text);
    assert.doesNotMatch(angle.text, invented, text);
  }
}
for (const [input, source, scale] of [
  ["She logs out of her account every five minutes.", /logs out of her account every five minutes/i, "recurring"],
  ["He chews his breakfast really loudly.", /chews his breakfast really loudly/i, "acoustic"],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(result.provenance?.constructionIds[0], "gtvh_scalar_composition", input);
  assert.equal(result.provenance?.humorOpportunity, scale, input);
  for (const angle of Object.values(result.angles)) assert.match(angle.text, source, input);
}
const lowerCaseLink = await run("she stacks five magazines instead of filing them.");
assert.equal(lowerCaseLink.outcome.type, "playful_angles");
assert.match(lowerCaseLink.angles.gentle.text, /^She stacks five magazines instead of filing them\./);
for (const [input, source, dynamic] of [
  ["She leaves wet towels on the floor.", /wet towels on the floor/i, "placement"],
  ["She puts empty bottles back inside the fridge.", /empty bottles.*back inside the fridge/i, "empty_return"],
  ["He uses nine bowls to make a simple salad.", /nine bowls to make a simple salad/i, "disproportion"],
  ["Tasting the soup six times while cooking.", /six times while cooking/i, "repetition"],
  ["Searching the room for glasses while wearing them.", /glasses.*wearing them/i, "search_overlap"],
  ["He leaves the radio playing in an empty room.", /radio playing in an empty room/i, "empty_audience"],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(result.provenance?.humorOpportunity, dynamic, input);
  const texts = Object.values(result.angles).map(({ text }) => text);
  assert.equal(new Set(texts).size, 3, input);
  for (const text of texts) assert.match(text, source, input);
}
for (const [input, evidence] of [
  ["He scrubs the table so hard it rattles.", /scrubs the table .* it rattles/i],
  ["She turns the radiator up until the bedroom feels sweltering.", /radiator up until the bedroom feels sweltering/i],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(new Set(result.provenance.humorFamilies).size, 3, input);
  assert.ok(result.provenance.constructionIds.every((id) => id.startsWith("pgc3_")), input);
  for (const { text } of Object.values(result.angles)) assert.match(text, evidence, input);
}
for (const [input, expected, evidence] of [
  ["sets four timers ten minutes apart", "spacing", /four timers.*ten minutes/i],
  ["puts orange juice back in the refrigerator with a tiny sip left", "remnant", /(?=.*orange juice)(?=.*tiny sip)(?=.*refrigerator)/i],
  ["packing the suitcase five minutes before the taxi arrives", "deadline", /packing the suitcase.*five minutes.*the taxi arrives/i],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(result.provenance?.humorOpportunity, expected, input);
  assert.equal(new Set(result.provenance.humorFamilies).size, 3, input);
  for (const { text } of Object.values(result.angles)) assert.match(text, evidence, input);
}
for (const [input, dynamic, anchors] of [
  ["He asks me to talk slowly while speaking very quickly himself.", "double_standard", [/talk slowly/i, /speaking very quickly/i]],
  ["She dislikes sweet tea but orders the sweetest one.", "contradiction", [/sweet tea/i, /sweetest one/i]],
  ["She arrives twenty minutes early and complains about waiting.", "consequence", [/twenty minutes early/i, /wait|countdown/i]],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(result.provenance?.humorOpportunity, dynamic, input);
  for (const { text } of Object.values(result.angles)) {
    for (const anchor of anchors) assert.match(text, anchor, input);
  }
}
for (const [input, evidence] of [
  ["leaving three empty tea cups around the kitchen table", [/three empty tea cups/i, /kitchen table/i]],
  ["singing narration about folding towels in the bedroom", [/folding towels/i, /bedroom/i, /sing|sung|song/i]],
  ["using a low theatrical voice when greeting the dog at the window", [/low theatrical voice/i, /dog/i, /window/i]],
  ["tasting the soup seven times while cooking", [/soup/i, /seven times/i, /cooking/i]],
  ["He burps and snores loudly in bed.", [/burps/i, /snores loudly/i, /bed/i]],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(new Set(result.provenance.humorFamilies).size, 3, input);
  for (const { text } of Object.values(result.angles)) {
    for (const fact of evidence) assert.match(text, fact, input);
  }
}
for (const [input, anchors] of [
  ["trainers left right in the middle of the corridor", [/trainers/i, /middle of the corridor/i]],
  ["went for bread and spent twenty minutes browsing the cereal aisle", [/bread/i, /twenty minutes/i, /browsing the cereal aisle/i]],
  ["has twenty open tabs on their laptop and refuses to close them", [/twenty open tabs/i, /their laptop/i, /close|closing/i]],
  ["making up elaborate nicknames for the dog and for me", [/elaborate nicknames/i, /dog/i, /me/i]],
  ["arguing with the satnav and taking an accidental detour", [/satnav/i, /accidental detour/i]],
]) {
  const result = await run(input);
  assert.equal(result.outcome.type, "playful_angles", input);
  assert.equal(new Set(result.provenance.humorFamilies).size, 3, input);
  for (const { text } of Object.values(result.angles)) {
    for (const anchor of anchors) assert.match(text, anchor, input);
  }
}
await expectProtected("She silently reads the menu.", "understood_unavailable_humor");
await expectProtected("She says chess is not a sport.", "clarification_needed");
await expectProtected("My partner always yoga is not an exercise.", "clarification_needed");
assert.equal(networkCalls, 0);

const p95 = timings.sort((a, b) => a - b)[Math.ceil(timings.length * 0.95) - 1];
assert.ok(p95 < 100, `Desktop p95 was ${p95.toFixed(2)} ms`);
console.log(`325/325 controls, ${eligible.length} focused eligible rows, zero network calls, desktop Node p95 ${p95.toFixed(2)} ms`);
console.table(Object.values(outcomes));
