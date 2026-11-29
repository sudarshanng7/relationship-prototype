import fs from "node:fs";
const arm=process.argv[2];
const engine=arm==="before"?"./engine-baseline.mjs":"./engine.mjs";
const {runUnified}=await import(engine);
const suite=JSON.parse(fs.readFileSync(new URL("./frozen.json",import.meta.url)));
const rows=suite.items.map(item=>{
 const result=runUnified(item.raw,{raw:item.raw,events:item.events,relations:item.relations});
 return {id:item.id,eligible:item.eligible,expectedContrast:item.intendedFunctionalContrast,
  graph:result.sharedGraph,gate:result.gate,stop:result.stop,candidates:result.candidates,
  planned:result.enhanced?.planned,cbcgc:result.enhanced?.alternatives,
  sourceResults:result.sourceResults,pool:result.pool,sharedCandidates:result.sharedCandidates};
});
fs.writeFileSync(new URL(`${arm}.json`,import.meta.url),JSON.stringify(rows,null,2));
const eligible=rows.filter(x=>x.eligible),negative=rows.filter(x=>!x.eligible);
const metrics={arm,total:rows.length,eligible:eligible.length,negative:negative.length,
  candidates:rows.reduce((n,x)=>n+x.candidates.length,0),
  positiveWithCandidates:eligible.filter(x=>x.candidates.length).length,
  negativeWithCandidates:negative.filter(x=>x.candidates.length).length,
  positivesWithPlans:eligible.filter(x=>x.planned?.length).length,
  candidatesBySource:rows.reduce((o,r)=>{for(const c of r.candidates)o[c.source]=(o[c.source]??0)+1;return o;},{}),
  stops:rows.reduce((o,r)=>(o[r.stop??"displayed"]=(o[r.stop??"displayed"]??0)+1,o),{})};
console.log(JSON.stringify(metrics));
