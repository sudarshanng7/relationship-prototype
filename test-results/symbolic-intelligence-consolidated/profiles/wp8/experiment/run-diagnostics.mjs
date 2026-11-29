import fs from "node:fs";
import "./reference-guard-loader.mjs";
import { retrieveIndexedKnowledge } from "./knowledge-retrieval.mjs";
import { composeCbcg } from "./composer.mjs";
import { interpretReframeSemantics } from "../../../../../src/lib/reframe-generator.ts";

const here = new URL("./", import.meta.url);
const read = (path) => JSON.parse(fs.readFileSync(new URL(path, here), "utf8"));
const wp6 = read("../../wp6/fresh-after-final.json");
const manual = read("./wp6-functional-facts.json");
const holdout = read("../frozen/cases.json");
const eligibleBound = (raw) => {
  const bound = interpretReframeSemantics(raw)?.bound ?? {};
  return { ...bound, outcomeType: "playful_angles" };
};
const summarize = (graph, bound) => {
  const result = composeCbcg(graph, bound, true);
  return { retrieved: graph.knowledgeAssociations ?? [], reasoning: result.knowledgeReasoning,
    opportunityCount: result.knowledgeReasoning?.opportunities?.length ?? 0,
    planCount: result.planned?.length ?? 0, candidates: result.candidates ?? [],
    rejected: result.rejected ?? [], stop: result.stop };
};

const wp6Ids = ["wp6-p01", "wp6-p02", "wp6-p03", "wp6-p04", "wp6-p05", "wp6-p06", "wp6-p09", "wp6-p10"];
const wp6Rows = wp6Ids.map((id) => {
  const row = wp6.find((item) => item.id === id);
  const notes = manual.cases.find((item) => item.id === id);
  const base = structuredClone(row.verified);
  const parserGraph = { ...base, knowledgeAssociations: row.associations ?? [] };
  const directAssociations = notes.functionalFacts.map((fact, index) => ({
    evidence: "knowledge", evidenceSource: "verified diagnostic annotation",
    eventId: base.events[Math.min(index, base.events.length - 1)].id,
    groundedRole: "object", mention: notes.object,
    relation: fact.relation, concept: fact.value,
  }));
  const manualGraph = { ...base, knowledgeAssociations: directAssociations };
  const automaticKnowledge = retrieveIndexedKnowledge(base);
  const correctedGraph = { ...base, knowledgeAssociations: automaticKnowledge.associations,
    knowledgeRetrievalTrace: automaticKnowledge.trace };
  return {
    id, raw: base.raw,
    requiredKnowledge: notes.functionalFacts,
    parserAssociationCount: parserGraph.knowledgeAssociations.length,
    arms: {
      A_currentParserAssociations: summarize(parserGraph, eligibleBound(base.raw)),
      B_verifiedFunctionalFacts: summarize(manualGraph, eligibleBound(base.raw)),
      C_correctedIndexedRetrieval: summarize(correctedGraph, eligibleBound(base.raw)),
    },
    retrievalTrace: automaticKnowledge.trace,
  };
});

const eventGraph = (item) => {
  const raw = item.raw;
  const events = item.verified_events.map((source, i) => {
    const actor = String(source.actor ?? "unknown");
    const actorSurface = /^(speaker|narrator|self)$/i.test(actor) ? (raw.match(/\bI\b/i)?.[0] ?? "unknown") :
      raw.toLowerCase().includes(actor.toLowerCase()) ? raw.slice(raw.toLowerCase().indexOf(actor.toLowerCase()), raw.toLowerCase().indexOf(actor.toLowerCase()) + actor.length) : "unknown";
    const action = source.action ?? source.state ?? "state";
    return { id: `h${i + 1}`, type: source.state ? "state" : "action", actor: actorSurface === "unknown" ? "unknown" : actorSurface,
      actorSurface, predicate: action, predicateLemma: action.toLowerCase().split(/\s+/)[0],
      directObject: source.object ?? source.resulting_state ?? source.capability ?? source.state ?? "",
      execution: "asserted", negation: false, polarity: "active", clauseSpan: raw };
  });
  const relations = events.slice(1).map((event, i) => ({ type: "functional_context", marker: "", sourceEventId: events[i].id,
    targetEventId: event.id, description: item.verified_relations[i]?.type ?? "annotated functional context" }));
  return { raw, events, relations };
};

const freshRows = holdout.cases.map((item) => {
  const verified = eventGraph(item);
  const automatic = interpretReframeSemantics(item.raw);
  const indexed = retrieveIndexedKnowledge(verified);
  const directFacts = item.functional_facts.map((value, i) => ({
    evidence: "knowledge", evidenceSource: "verified diagnostic annotation", eventId: verified.events[Math.min(i, verified.events.length - 1)]?.id,
    groundedRole: "object", mention: verified.events[0]?.directObject ?? "",
    relation: "verified_functional_fact", concept: value,
  }));
  const a = summarize({ ...verified, knowledgeAssociations: automatic?.canonical?.context?.associations ?? [] }, eligibleBound(item.raw));
  const b = summarize({ ...verified, knowledgeAssociations: directFacts }, eligibleBound(item.raw));
  const c = summarize({ ...verified, knowledgeAssociations: indexed.associations }, eligibleBound(item.raw));
  return { id: item.id, raw: item.raw,
    automaticParser: { associations: automatic?.canonical?.context?.associations ?? [],
      eventCount: automatic?.canonical?.events?.length ?? 0 },
    verifiedFunctionalFactCount: item.functional_facts.length,
    arms: { A_automaticParserKnowledge: a, B_verifiedFunctionalFacts: b, C_correctedIndexedRetrieval: c },
    retrievalTrace: indexed.trace };
});

const report = { wp6Diagnostic: wp6Rows, freshHoldout: freshRows,
  summary: {
    wp6: Object.fromEntries(["A_currentParserAssociations", "B_verifiedFunctionalFacts", "C_correctedIndexedRetrieval"].map((arm) => [arm, {
      n: wp6Rows.length,
      retrievedCases: wp6Rows.filter((r) => r.arms[arm].retrieved.length > 0).length,
      consumedCases: wp6Rows.filter((r) => r.arms[arm].reasoning?.consumed?.some((entry) => entry.decision === "distinct_explicit_function")).length,
      opportunities: wp6Rows.reduce((sum, r) => sum + r.arms[arm].opportunityCount, 0),
      plans: wp6Rows.reduce((sum, r) => sum + r.arms[arm].planCount, 0),
      candidates: wp6Rows.reduce((sum, r) => sum + r.arms[arm].candidates.length, 0),
    }])),
    holdout: Object.fromEntries(["A_automaticParserKnowledge", "B_verifiedFunctionalFacts", "C_correctedIndexedRetrieval"].map((arm) => [arm, {
      n: freshRows.length,
      retrievedCases: freshRows.filter((r) => r.arms[arm].retrieved.length > 0).length,
      opportunities: freshRows.reduce((sum, r) => sum + r.arms[arm].opportunityCount, 0),
      plans: freshRows.reduce((sum, r) => sum + r.arms[arm].planCount, 0),
      candidates: freshRows.reduce((sum, r) => sum + r.arms[arm].candidates.length, 0),
    }]))
  }};
fs.writeFileSync(new URL("./diagnostics.json", here), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report.summary, null, 2));
