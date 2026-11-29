import fs from "node:fs";
const item=JSON.parse(fs.readFileSync(new URL("./particle-blind.json",import.meta.url)));
for(const [tag,path] of [["before","../wp1/engine.mjs"],["after","./engine.mjs"]]){
 const {runUnified}=await import(path);
 const result=runUnified(item.text);
 fs.writeFileSync(new URL(`particle-${tag}.json`,import.meta.url),JSON.stringify({id:item.id,graph:result.sharedGraph,candidates:result.candidates,stop:result.stop}));
 console.log(JSON.stringify({tag,id:item.id,graph:Boolean(result.sharedGraph),events:result.sharedGraph?.events.length??0,
   candidates:result.candidates.length,stop:result.stop??"displayed"}));
}
