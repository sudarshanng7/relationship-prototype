import { runUnified } from "./engine.mjs";
import { FROZEN_INDEPENDENT_EVALUATION_DATASET as cases } from "../../knowledge/mvp-coverage/frozen_independent_evaluation_dataset.js";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
const ordered=cases.map((row,index)=>({row,index,key:createHash("sha256").update("PG-unified-complete/"+index).digest("hex")}))
  .filter(({row})=>row.expectedOutcome==="playful_angles")
  .sort((a,b)=>a.key.localeCompare(b.key));
const picked=[];
for(const row of ordered) {
  if(picked.some(item=>item.row.familyId===row.row.familyId)) continue;
  picked.push(row);
  if(picked.length===12) break;
}
const output=picked.map(({row,index})=>({id:"N"+(index+1),input:row.input,category:row.cat,family:row.familyId,...runUnified(row.input)}));
writeFileSync(new URL("fresh-replay.json",import.meta.url),JSON.stringify(output));
console.log(output.map(({id,baseline,candidates})=>[id,baseline.length,candidates.length]));
