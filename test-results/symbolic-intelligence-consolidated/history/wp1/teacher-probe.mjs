import { readFileSync,writeFileSync } from "node:fs";
const version=process.argv[2] ?? "after";
const {runUnified}=await import(version==="before" ? "../semantic-generalization/engine.mjs" : "./engine.mjs");
const local=(x)=>new URL(x,import.meta.url);
const proposals=JSON.parse(readFileSync(local("teacher-proposals.json")));
const fold=(s)=>String(s??"").toLowerCase().replace(/[\s\u2019]+/g," ").trim();
function verify(expected,graph) {
  const errors=[];
  const events=graph?.events??[];
  for (const e of expected.events) {
    const entry=events.find(actual=>(!e.lemma||fold(actual.predicateLemma).split(" ")[0]===fold(e.lemma)) &&
      (!e.actorSurface||fold(actual.actorSurface)===fold(e.actorSurface)) &&
      (!e.patient||fold(actual.patient)===fold(e.patient)) &&
      (!e.status||actual.execution===e.status) &&
      (!e.unknownActor||!actual.actorSurface && actual.actor==="unknown"));
    if(!entry) {errors.push({event:e,reason:"predicate/actor/status"});continue;}
    for(const [key,value] of Object.entries({directObject:e.object,physicalState:e.state,time:e.time,reportedClaim:e.claim,
      place:e.place,quantity:e.quantity})) {
      const actual=key==="place"? entry.prepPhrase?.object:key==="quantity"?entry.quantity?.value:entry[key];
      if(value!==undefined&&fold(actual)!==fold(value))errors.push({event:e,reason:key,actual});
    }
  }
  if(expected.link&&!graph?.relations.some(e=>fold(e.marker)===fold(expected.link)))errors.push({reason:"relation",expected:expected.link});
  if(expected.assertedCount!==undefined&&events.filter(e=>e.execution==="asserted"&&!e.negation).length!==expected.assertedCount) {
    errors.push({reason:"asserted event count",expected:expected.assertedCount});
  }
  return errors;
}
const rows=proposals.map(({id,text,cluster,expect})=>{
  const result=runUnified(text);
  const errors=verify(expect,result.sharedGraph);
  return {id,text,cluster,expect,errors,...result};
});
writeFileSync(local("teacher-"+version+".json"),JSON.stringify(rows,null,2));
for(const r of rows)console.log(r.id,r.errors.length?JSON.stringify(r.errors):"PASS");
