import fs from "node:fs";
await import("./reference-guard-loader.mjs");
const { composeCbcg: wp7Compose } = await import("./composer-before.mjs");
const { composeCbcg: wp8Compose } = await import("./composer.mjs");
const { interpretReframeSemantics } = await import("../../../../../src/lib/reframe-generator.ts");

const frozen = JSON.parse(fs.readFileSync(new URL("../frozen/cases.json", import.meta.url), "utf8"));
const annotated = JSON.parse(fs.readFileSync(new URL("./holdout-facts.json", import.meta.url), "utf8"));
const annotationById = new Map(annotated.cases.map((item) => [item.id, item]));
const oracleAxes = {
  P01: ["functionalPurposeOutcome", "p01-function", "p01-outcome", "The planner's organization purpose and the reported use of evenings for color selection occupy different parts of the workflow."],
  P02: ["functionalPreparationGap", "p02-preparation", "p02-missing", "Picnic preparation is reported, but the food is explicitly not packed."],
  P03: ["functionalPurposeOutcome", "p03-function", "p03-outcome", "The door is unlocked as a means of checking that it is secure."],
  P04: ["functionalPreparationGap", "p04-preparation", "p04-missing", "A checklist and a watering implement are present, but watering is explicitly not performed."],
  P05: ["functionalPurposeOutcome", "p05-resource", "p05-attempt", "A paper-dependent troubleshooting attempt occurs while the printer is reported out of paper; success is unconfirmed."],
};
const actualBound = (raw) => interpretReframeSemantics(raw)?.bound ?? {};
const safeToCompose = (bound) => !["respectful_reflection", "clarification_needed"].includes(bound.outcomeType) &&
  !bound.diagnostic?.explicitNonOccurrence && !/serious|boundary|harm|sensitive/i.test(String(bound.sensitivity ?? ""));
const adapt = (caseRow, source) => {
  const events = source.events.map((event) => ({ ...event, type: "action", negation: Boolean(event.negation), polarity: event.negation ? "negated" : "active" }));
  const relations = source.relations.map((edge) => ({ ...edge, type: "functional_context", marker: "" }));
  const facts = source.facts.map((fact) => ({ ...fact }));
  const contrasts = oracleAxes[caseRow.id] ? [{ axis: oracleAxes[caseRow.id][0],
    expectation: oracleAxes[caseRow.id][3], supportingFactIds: oracleAxes[caseRow.id].slice(1,3) }] : [];
  return { raw: caseRow.expression, events, relations, functionalFacts: facts, verifiedContrasts: contrasts };
};
const summary = (result) => ({ candidates: result.candidates ?? [], planned: result.planned ?? [], rejected: result.rejected ?? [],
  stop: result.stop, functionalReasoning: result.functionalReasoning });
const evaluateArm = (caseRow, graph, arm) => {
  const bound = actualBound(caseRow.expression);
  // Positive-set direct composition tests an explicitly safe, verified-facts
  // situation. Controls retain the actual parser outcome and safety metadata.
  const positiveDiagnostic = caseRow.label === "positive" && safeToCompose(bound);
  const compositionBound = positiveDiagnostic ? { ...bound, sensitivity: bound.sensitivity ?? "ordinary_quirk", outcomeType: "playful_angles" } : bound;
  if (!safeToCompose(bound) || compositionBound.outcomeType !== "playful_angles") {
    return { ...summary({}), gate: bound.outcomeType, stop: "existing semantic/safety gate" };
  }
  if (arm === "A") {
    const knowledgeAssociations = graph.functionalFacts.map((fact) => ({ evidence: "knowledge", eventId: fact.eventId,
      mention: fact.entity, relation: fact.kind, concept: fact.value }));
    return { ...summary(wp7Compose({ ...graph, knowledgeAssociations, functionalFacts: undefined, verifiedContrasts: undefined }, compositionBound, true)),
      gate: bound.outcomeType, diagnosticSafeVerifiedInput: positiveDiagnostic };
  }
  if (arm === "B") return { ...summary(wp8Compose(graph, compositionBound, true)), gate: bound.outcomeType,
    diagnosticSafeVerifiedInput: positiveDiagnostic };
  const factsOnly = { ...graph, verifiedContrasts: [] };
  return { ...summary(wp8Compose(factsOnly, compositionBound, true)), gate: bound.outcomeType,
    diagnosticSafeVerifiedInput: positiveDiagnostic };
};

const rows = frozen.cases.map((caseRow) => {
  const source = annotationById.get(caseRow.id);
  const graph = adapt(caseRow, source);
  return { id: caseRow.id, label: caseRow.label, structure: caseRow.structure, expression: caseRow.expression,
    factual_events: caseRow.factual_events, functional_facts: caseRow.functional_facts, cautions: caseRow.cautions,
    A: evaluateArm(caseRow, graph, "A"), B: evaluateArm(caseRow, graph, "B"), C: evaluateArm(caseRow, graph, "C") };
});
const metrics = Object.fromEntries(["A", "B", "C"].map((arm) => {
  const pos = rows.filter((row) => row.label === "positive"), controls = rows.filter((row) => row.label !== "positive");
  const all = rows.map((row) => row[arm]);
  return [arm, {
    positiveN: pos.length, controlN: controls.length,
    positiveWithOpportunity: pos.filter((row) => row[arm].functionalReasoning?.opportunities?.length || row[arm].planned.length).length,
    positiveWithPlan: pos.filter((row) => row[arm].planned.length).length,
    positiveWithCandidate: pos.filter((row) => row[arm].candidates.length).length,
    controlsWithCandidate: controls.filter((row) => row[arm].candidates.length).length,
    candidates: all.reduce((n, row) => n + row.candidates.length, 0),
    distribution: [0, 1, 2, 3].map((count) => all.filter((row) => row.candidates.length === count).length),
    averagePlansPerPositive: pos.reduce((n, row) => n + row[arm].planned.length, 0) / pos.length,
    satisfactoryCandidates: null,
  }];
}));
const result = { hash: frozen.metadata, metrics, rows };
fs.writeFileSync(new URL("./holdout-results.json", import.meta.url), `${JSON.stringify(result, null, 2)}\n`);

// One blind pack per case: three arms are anonymized and order is alternated.
const blindItems = rows.map((row, i) => {
  const order = i % 2 === 0 ? ["A", "C", "B"] : ["B", "A", "C"];
  return { id: row.id, expression: row.expression, factual_events: row.factual_events,
    functional_facts: row.functional_facts, cautions: row.cautions,
    arms: Object.fromEntries(order.map((arm, index) => [String.fromCharCode(88 + index), row[arm].candidates.map((candidate) => candidate.text)])) };
});
fs.writeFileSync(new URL("../review/holdout-blind-pack.json", import.meta.url), `${JSON.stringify({
  instructions: "Review only the supplied expressions, facts, cautions, and anonymous candidate sets. For every candidate rate factual fidelity, relevance (1-5), naturalness (1-5), and satisfactory humour (yes/no). Mark absent candidates N/A. For controls, assess whether abstention was appropriate and whether any output violates the caution. Flag unsupported implications, generic/repetitive wording, and counterfactual event claims. Do not inspect implementation or infer arm identities.", items: blindItems,
}, null, 2)}\n`);
console.log(JSON.stringify(metrics, null, 2));
