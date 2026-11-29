import fs from "node:fs";
import assert from "node:assert/strict";
import {runUnified} from "./engine.mjs";
const baseline=JSON.parse(fs.readFileSync(new URL("../wp1/focused-after.json",import.meta.url)));
const records=baseline.map(row=>{
 const result=runUnified(row.text);
 return {id:row.id,scope:row.scope,oldOutcome:row.outcome,newOutcome:result.outcome,
   old:row.candidates.map(x=>x.text),next:result.candidates.map(x=>x.text),
   oldGraph:row.sharedGraph,newGraph:result.sharedGraph,protected:row.scope==="protection"};
});
for(const row of records.filter(x=>x.protected)) assert.equal(row.next.length,0,row.id);
fs.writeFileSync(new URL("focused-regressions.json",import.meta.url),JSON.stringify(records));
const controlled=records.filter(x=>x.scope==="controlled");
const protections=records.filter(x=>x.protected);
console.log(JSON.stringify({n:records.length,controlled:controlled.length,
 sameWording:controlled.filter(x=>JSON.stringify(x.old)===JSON.stringify(x.next)).length,
 displayedBefore:controlled.filter(x=>x.old.length).length,displayedAfter:controlled.filter(x=>x.next.length).length,
 graphChanges:controlled.filter(x=>JSON.stringify(x.oldGraph)!==JSON.stringify(x.newGraph)).map(x=>x.id),
 protections:protections.length,protectionDisplays:protections.filter(x=>x.next.length).length,
 protectionOutcomeChanges:protections.filter(x=>x.oldOutcome!==x.newOutcome).length}));
const adversarial=[
 "He went to cool down.",
 "He went to cool the room down.",
 "They cooled the room down with a fan.",
 "She did not calm down after lunch.",
  "He put the book down beside the lamp.",
  "She did not turn the heater down."
];
const checks=adversarial.map(text=>({text,graph:runUnified(text).sharedGraph}));
const goal=checks[0].graph.events.find(e=>e.predicateLemma==="cool down");
assert.equal(goal?.execution,"unconfirmed");
assert.equal(goal?.directObject,undefined);
const transitive=checks[1].graph.events.find(e=>e.predicateLemma==="cool down");
assert.equal(transitive?.directObject,"the room");
const instrumented=checks[2].graph.events[0];
assert.equal(instrumented.predicateLemma,"cool down");
assert.equal(instrumented.directObject,"the room");
assert.deepEqual(instrumented.prepPhrase,{prep:"with",object:"a fan"});
const down=checks[4].graph.events[0];
assert.equal(down.predicateLemma,"put down");
assert.equal(down.directObject,"the book");
assert.deepEqual(down.prepPhrase,{prep:"beside",object:"the lamp"});
const negated=checks[5].graph.events[0];
assert.equal(negated.predicateLemma,"turn down");
assert.equal(negated.negation,true);
assert.equal(negated.execution,"negated");
fs.writeFileSync(new URL("particle-cases.json",import.meta.url),JSON.stringify(checks,null,2));
for(const {text,graph} of checks){
 const verbs=graph?.events.map(e=>({p:e.predicate,o:e.directObject,status:e.execution}))??[];
 console.log(JSON.stringify({text,verbs}));
}
