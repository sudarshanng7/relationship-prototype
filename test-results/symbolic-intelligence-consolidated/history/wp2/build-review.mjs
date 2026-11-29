import fs from "node:fs";
const cases=JSON.parse(fs.readFileSync(new URL("../wp1/holdout.json",import.meta.url)));
const automatic=JSON.parse(fs.readFileSync(new URL("automatic-after.json",import.meta.url)));
const verified=JSON.parse(fs.readFileSync(new URL("verified-after.json",import.meta.url)));
const rows=cases.map((c,i)=>{
 const a=automatic[i],v=verified[i];
 const x=i%2? a:v, y=i%2? v:a;
 return {id:c.id,expression:c.text,X:x.candidates.map(q=>q.text),Y:y.candidates.map(q=>q.text)};
});
fs.writeFileSync(new URL("composition-blind-review.json",import.meta.url),JSON.stringify(rows,null,2));
