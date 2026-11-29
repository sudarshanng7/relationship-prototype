import assert from "node:assert/strict";
import { runUnified } from "./engine.mjs";
import { rankPool } from "./selection.mjs";

const negated=runUnified("She bought no extra mug even though the cabinet was already overflowing.");
assert.ok(negated.baseline.length);
assert.equal(negated.candidates.length,0);
assert.equal(negated.stop,"denied capacity premise");

const omitted=runUnified("He fills the washing machine and forgets to press start.");
assert.ok(Object.isFrozen(omitted.sharedGraph.events[0]));
assert.equal(omitted.sharedGraph.events[1].execution,"omitted");
assert.equal(omitted.sharedGraph.events[2].execution,"asserted");
assert.equal(omitted.sharedGraph.relations[0].targetEventId,omitted.sharedGraph.events[1].id);
assert.equal(rankPool([{text:"He presses start. The opening act goes ahead.",source:"GTVH"}],
  omitted.sharedGraph,omitted.sharedGraph.raw).picked.length,0);
assert.equal(rankPool([{text:"He presses start. The opening act goes ahead.",source:"CBCG"}],
  omitted.sharedGraph,omitted.sharedGraph.raw).picked.length,0);

const mixed=runUnified("She returns an empty juice jug to the fridge.");
assert.deepEqual(new Set(mixed.candidates.map(({source})=>source)),new Set(["GTVH","CBCG"]));
const rankInput=mixed.pool.map(({text,source})=>({text,source}));
const reverse=rankInput.map(item=>({...item,source:item.source==="GTVH"?"CBCG":"GTVH"})).reverse();
assert.deepEqual(rankPool(rankInput,mixed.sharedGraph,mixed.sharedGraph.raw).picked.map(x=>x.text),
  rankPool(reverse,mixed.sharedGraph,mixed.sharedGraph.raw).picked.map(x=>x.text));
for (const input of [
  "He threatens me when I ask whether the dishes are finished.",
  "She might scrub the board hard enough to make the dishes rattle.",
  "He says she scrubs the board hard enough to make the dishes rattle.",
]) assert.equal(runUnified(input).candidates.length,0);
console.log("Capacity negation, shared omission invariants, source-blind rank, mixed output, safety and non-actual assertions passed.");
