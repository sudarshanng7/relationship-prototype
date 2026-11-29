import fs from "node:fs";
import {runUnified} from "./engine.mjs";
import {oracle} from "./oracle.mjs";
const cases=JSON.parse(fs.readFileSync(new URL("../wp1/holdout.json",import.meta.url)));
for (const arm of ["automatic","verified"]) {
 const rows=cases.map(row=>{
  const result=arm==="automatic"?runUnified(row.text):runUnified(row.text,oracle[row.id]);
  return {id:row.id,arm,graph:result.sharedGraph,gate:result.gate,stop:result.stop,
   candidates:result.candidates,pool:result.pool,selectionRejections:result.selectionRejections,
   sourceResults:result.sourceResults,cbcgc:result.enhanced?.alternatives,cbcgs:result.sharedCandidates};
 });
 fs.writeFileSync(new URL(`${arm}-after.json`,import.meta.url),JSON.stringify(rows,null,2));
 console.log(arm,JSON.stringify({cases:rows.length,graphs:rows.filter(x=>x.graph).length,
  displayed:rows.filter(x=>x.candidates?.length).length,candidates:rows.reduce((n,x)=>n+(x.candidates?.length??0),0),
  stops:rows.reduce((a,x)=>(a[x.stop??"displayed"]=(a[x.stop??"displayed"]??0)+1,a),{})}));
}
