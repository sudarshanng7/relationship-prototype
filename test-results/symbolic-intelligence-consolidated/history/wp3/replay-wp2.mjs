import fs from "node:fs";
import {runUnified} from "./engine.mjs";
import {oracle} from "../wp2/oracle.mjs";
const cases=JSON.parse(fs.readFileSync(new URL("../wp1/holdout.json",import.meta.url)));
const rows=cases.map(c=>({id:c.id,...runUnified(c.text,oracle[c.id])}));
fs.writeFileSync(new URL("wp2-after.json",import.meta.url),JSON.stringify(rows));
console.log(JSON.stringify({n:rows.length,displayed:rows.filter(x=>x.candidates.length).length,
 candidates:rows.reduce((n,x)=>n+x.candidates.length,0),ids:rows.filter(x=>x.candidates.length).map(x=>x.id),
 sources:rows.flatMap(x=>x.candidates.map(c=>c.source))}));
