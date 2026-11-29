import fs from "node:fs";
await import("./reference-guard-loader.mjs");
const { composeCbcg: wp7Compose } = await import("./composer-before.mjs");
const { composeCbcg: wp8Compose } = await import("./composer.mjs");

const rows = JSON.parse(fs.readFileSync(new URL("../../wp6/fresh-after-final.json", import.meta.url), "utf8"));
const annotations = JSON.parse(fs.readFileSync(new URL("./wp6-functional-annotations.json", import.meta.url), "utf8"));
const ids = ["wp6-p01", "wp6-p02", "wp6-p03", "wp6-p04", "wp6-p05", "wp6-p06", "wp6-p09", "wp6-p10"];
const results = ids.map((id) => {
  const source = rows.find((row) => row.id === id);
  const annotation = annotations.cases.find((item) => item.id === id);
  const bound = { outcomeType: "playful_angles", sensitivity: "ordinary_quirk", diagnostic: {}, groundedEvent: source.verified.events[0] };
  const originalGraph = structuredClone(source.verified);
  const directFacts = annotation.facts.map((fact) => ({ ...fact }));
  const oldResult = wp7Compose({ ...originalGraph, knowledgeAssociations: directFacts.map((fact) => ({
    evidence: "knowledge", relation: fact.kind, eventId: fact.eventId, mention: fact.entity, concept: fact.value,
  })) }, bound, true);
  const factGraph = { ...originalGraph, functionalFacts: directFacts,
    // Preserve event connectivity but withhold semantic contrast labels from the facts-only arm.
    relations: originalGraph.relations.map((edge) => ({ type: "functional_context", marker: "",
      sourceEventId: edge.sourceEventId, targetEventId: edge.targetEventId })) };
  const oracleGraph = { ...factGraph, verifiedContrasts: [annotation.contrast] };
  const b = wp8Compose(oracleGraph, bound, true);
  const c = wp8Compose(factGraph, bound, true);
  return { id, raw: source.verified.raw,
    A: { opportunities: 0, plans: oldResult.planned.length, candidates: oldResult.candidates },
    B: { opportunities: 1, plans: b.planned.length, candidates: b.candidates, rejected: b.rejected },
    C: { trace: c.functionalReasoning?.trace, opportunities: c.functionalReasoning?.opportunities,
      plans: c.planned, candidates: c.candidates, rejected: c.rejected, stop: c.stop },
  };
});
const output = { results, summary: Object.fromEntries(["A", "B", "C"].map((arm) => [arm, {
  cases: results.length,
  casesWithOpportunity: arm === "C" ? results.filter((r) => r.C.opportunities?.length).length :
    arm === "B" ? results.filter((r) => r.B.opportunities).length : 0,
  plans: results.reduce((sum, r) => sum + (arm === "C" ? r.C.plans.length : r[arm].plans), 0),
  candidates: results.reduce((sum, r) => sum + (arm === "C" ? r.C.candidates.length : r[arm].candidates.length), 0),
  satisfactoryToIndependentReview: null,
}]))};
fs.writeFileSync(new URL("./wp6-comparison.json", import.meta.url), `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify(output.summary, null, 2));
