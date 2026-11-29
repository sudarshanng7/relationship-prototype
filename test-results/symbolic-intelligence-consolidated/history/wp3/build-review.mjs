import fs from "node:fs";
const suite=JSON.parse(fs.readFileSync(new URL("./frozen.json",import.meta.url)));
const before=JSON.parse(fs.readFileSync(new URL("./before.json",import.meta.url)));
const after=JSON.parse(fs.readFileSync(new URL("./after.json",import.meta.url)));
const rows=suite.items.map((item,i)=>{
 const x=i%2?before[i]:after[i],y=i%2?after[i]:before[i];
 return {id:item.id,text:item.raw,verifiedFacts:{events:item.events,relations:item.relations},
  X:x.candidates.map(c=>c.text),Y:y.candidates.map(c=>c.text)};
});
fs.writeFileSync(new URL("blind-review.json",import.meta.url),JSON.stringify(rows,null,2));
