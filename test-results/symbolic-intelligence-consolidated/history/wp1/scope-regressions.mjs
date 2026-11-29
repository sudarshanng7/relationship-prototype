import assert from "node:assert/strict";
import { runUnified } from "./engine.mjs";
import { rankPool } from "./selection.mjs";

const placement=runUnified("Steps out of the hall leaving cupboard doors wide open.");
assert.equal(placement.sharedGraph.events[0].actor,"unknown");
assert.equal(placement.sharedGraph.events[0].actorSurface,undefined);
assert.equal(placement.sharedGraph.events[1].directObject,"cupboard doors");
assert.equal(placement.sharedGraph.events[1].physicalState,"wide open");
assert.ok(!placement.candidates.some(({text})=>/\b(?:he|she|my partner)\b/i.test(text)));

const phase=runUnified("She runs a wash and leaves the wet aprons in the drum until evening.");
assert.equal(phase.sharedGraph.events[1].predicateLemma,"leave");
assert.equal(phase.sharedGraph.events[1].directObject,"the wet aprons");
assert.equal(phase.sharedGraph.events[1].time,"until evening");

const alternative=runUnified("He drapes his wet coat over the chair instead of hanging it.");
assert.equal(alternative.sharedGraph.events[1].execution,"omitted");
assert.equal(alternative.sharedGraph.events[1].directObject,"his wet coat");

const forget=runUnified("She forgets to feed the fish and the bowl gets cloudy.");
const f=forget.sharedGraph?.events.find(e=>e.predicate==="feed");
assert.ok(!f || f.execution==="omitted","unexecuted action must never be asserted");
const protectedSample=runUnified("He threatens me when I ask him to close the drawers.");
assert.equal(protectedSample.outcome,"respectful_reflection");
assert.equal(protectedSample.candidates.length,0);
const negated=runUnified("She did not buy another mug even though the cupboard was packed full.");
assert.equal(negated.candidates.length,0);

const preference=runUnified("She says she does not want supper and then eats my chips.");
assert.ok(preference.candidates[0]?.text.includes("She says she does not want supper and then eats my chips."));
for (const source of ["GTVH","CBCG"]) {
  const fragment={source,text:"The exception: eats my chips. That's an interesting menu rule."};
  const complete={source,text:"She says she does not want supper and then eats my chips. The small print overturned the headline."};
  const selected=rankPool([fragment,complete],preference.sharedGraph,preference.sharedGraph.raw);
  assert.equal(selected.picked[0]?.text,complete.text);
  assert.ok(selected.rejected.some(({text,reason})=>text===fragment.text && reason.includes("subject")));
}
console.log("Unknown participant, carried state, bounded time, alternative omission, negation, safety and source-blind fragment selection passed.");
