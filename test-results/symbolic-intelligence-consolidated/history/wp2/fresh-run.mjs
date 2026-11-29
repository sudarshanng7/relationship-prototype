import fs from "node:fs";
const [enginePath,tag]=process.argv.slice(2);
const {runUnified}=await import(enginePath);
const input=JSON.parse(fs.readFileSync(new URL("./fresh-blind.json",import.meta.url)));
const cases=input.cases;
const rows=cases.map(x=>({id:x.id,...runUnified(x.text)}));
fs.writeFileSync(new URL(`fresh-${tag}.json`,import.meta.url),JSON.stringify(rows));
const summary={n:rows.length,graphs:rows.filter(x=>x.sharedGraph).length,events:rows.reduce((n,x)=>n+(x.sharedGraph?.events?.length??0),0),
 displayed:rows.filter(x=>x.candidates.length).length,candidates:rows.reduce((n,x)=>n+x.candidates.length,0),
 stops:rows.reduce((o,x)=>(o[x.stop??"displayed"]=(o[x.stop??"displayed"]??0)+1,o),{}),
 semantic:rows.filter(x=>x.sharedGraph?.events?.length&&x.sharedGraph.events.every(e=>e.actor!=="unknown"||e.voice==="passive")).length};
console.log(JSON.stringify(summary));
