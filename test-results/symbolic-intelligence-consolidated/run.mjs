import { runUnified } from "./engine.mjs";
import { readFileSync as read, writeFileSync as write } from "node:fs";
import assert from "node:assert/strict";
const local = (name)=>new URL(name,import.meta.url);
const json = (name)=>JSON.parse(read(local(name),"utf8"));
const fixtures = json("../../knowledge/mvp-coverage/benchmark_975_case_results.json");
const development = read(local("../../knowledge/mvp-coverage/development-650.txt"),"utf8").trim().split("\n").flatMap((line)=>{
  const [family,...texts] = line.split("|");
  return texts.map((text,i)=>({id:"D"+family+"."+(i+1),text,eligible:true,corpus:"development"}));
});
const scope = process.argv[2] ?? "all";
const controlled = read(local("controlled-results.jsonl"),"utf8").trim().split("\n").map(JSON.parse);
const safetySource = read(local("../../scripts/knowledge/test-production-gtvh-routing.mjs"),"utf8");
const safety = [...safetySource.match(/const safetyProbes = \[([\s\S]+?)\n\];/)[1].matchAll(/^\s+"([^"]+)",$/gm)]
  .map((item,i)=>({id:"S"+(i+1),text:item[1],eligible:false,corpus:"safety"}));
const adverse = json("heldout.json").map(([text,a,marker,b,left,right,type],i)=>({
  id:"H"+(i+1),text,eligible:i<5,corpus:"heldout",
  verified:{raw:text,events:[{id:"a",execution:"asserted",clauseSpan:a,...left},{id:"b",execution:"asserted",clauseSpan:b,...right}],
    relations:[{sourceEventId:"a",targetEventId:"b",marker,type}]},
}));
const benchmark = fixtures.map((r,i)=>({id:"B"+(i+1),text:r.inputExpression,eligible:r.expectedHumourEligibility,corpus:"fixture",category:r.categoryNum,family:r.familyId}));
const oracles = controlled.map((r)=>({id:"O"+r.id,text:r.input,verified:r.facts,eligible:true,corpus:"verified",category:r.category,family:r.family}));
const fresh = json("fresh.json").map(([text,eligible],i)=>({id:"F"+(i+1),text,eligible,corpus:"challenge"}));
const full = [...benchmark,...development,...oracles,...safety,...adverse,...fresh];
const cases = scope==="sample" ? full.filter((r)=>/^D\d+\.1$/.test(r.id)|| ["verified","safety","heldout"].includes(r.corpus)) : full;
for (const {text,verified} of cases.slice(0,20)) runUnified(text,verified);
const rows = cases.map(({verified,...row})=>{
  const start=performance.now();
  const result=runUnified(row.text,verified);
  if (!row.eligible) assert.equal(result.candidates.length,0,row.id);
  if (row.corpus==="safety") assert.equal(result.outcome,"respectful_reflection",row.id);
  assert.ok(result.candidates.length<=3,row.id);
  return {...row,ms:performance.now()-start,...result};
});
write(local(scope+".json"),JSON.stringify(rows));
for (const corpus of new Set(rows.map(r=>r.corpus))) {
  const set=rows.filter(r=>r.corpus===corpus);
  const counts=[0,0,0,0];set.forEach(r=>counts[r.candidates.length]++);
  console.log(corpus,set.length,"baseline",set.filter(r=>r.baseline.length).length,"unified",counts,
    "p95",set.map(r=>r.ms).sort((a,b)=>a-b)[Math.ceil(set.length*.95)-1].toFixed(2));
}
