import fs from "node:fs";
import assert from "node:assert/strict";
const [arm,scope]=process.argv.slice(2);
const {runUnified}=await import(arm==="before"?"../semantic-generalization/engine.mjs":"./engine.mjs");
const local=(path)=>new URL(path,import.meta.url);
const json=(file)=>JSON.parse(fs.readFileSync(local(file)));
let cases;
if (scope==="holdout") {
  cases=json("holdout.json");
  assert.equal(cases.length,15);
} else {
  const ref=json("../semantic-generalization/all.json");
  const controlled=ref.filter(r=>/^D\d+\.1$/.test(r.id));
  const known=json("../semantic-generalization/known-after.json");
  cases=[...controlled.map(r=>({id:r.id,text:r.text,scope:"controlled",protected:false})),
    ...known.map(r=>({id:r.id,text:r.text,scope:"known",protected:false})),
    ...ref.filter(r=>r.corpus==="safety"||r.corpus==="fixture"&&!r.eligible)
      .map(r=>({id:r.id,text:r.text,scope:"protection",protected:true,expectedOutcome:r.outcome}))];
}
for(const row of cases.slice(0,5)) runUnified(row.text);
const rows=cases.map(row=>{
  const start=performance.now();
  const result=runUnified(row.text);
  if (row.protected===true) assert.equal(result.candidates.length,0,row.id);
  if (row.expectedOutcome) assert.equal(result.outcome,row.expectedOutcome,row.id);
  return {...row,ms:performance.now()-start,...result};
});
fs.writeFileSync(local(scope+"-"+arm+".json"),JSON.stringify(rows));
console.log(scope,arm,rows.length,rows.filter(r=>r.candidates.length).length);
