import fs from "node:fs";
import "./knowledge-override.mjs";
import "./reference-guard-loader.mjs";

const enginePath = process.env.PG_WP6_ENGINE ?? "./engine.mjs";
const suitePath = process.env.PG_WP6_SUITE ?? "./frozen/cases.json";
const { runUnified } = await import(new URL(enginePath, import.meta.url));
const { interpretReframeSemantics } = await import("../../../../../src/lib/reframe-generator.ts");
const suite = JSON.parse(fs.readFileSync(new URL(suitePath, import.meta.url), "utf8"));
const items = suite.items ?? [...(suite.positives ?? []), ...(suite.negativeControls ?? [])];
const relationShape = (type) => {
  const label = String(type ?? "").toLowerCase();
  if (/conditional|hypothetical/.test(label)) return { type: "embedded", marker: "if" };
  if (/purpose|intention/.test(label)) return { type: "purpose", marker: "to" };
  if (/overlap|simultaneous/.test(label)) return { type: "temporal_simultaneous", marker: "while" };
  if (/sequence|precedes|deferral|completion/.test(label)) return { type: "temporal_sequence", marker: "then" };
  if (/contrast|outcome|undermin|duplicate|redundan|not.used|not-consulted/.test(label)) return { type: "contrast", marker: "but" };
  if (/compatible|complement|instrumental.fit|normal.use|substitution/.test(label)) return { type: "coordination", marker: "and" };
  return { type: "coordination", marker: "and" };
};
const sourceActor = (actor, raw) => {
  if (!actor) return "unknown";
  const exact = raw.match(new RegExp(actor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  if (exact) return exact[0];
  const lowerActor = actor.toLowerCase();
  if (/^(?:speaker|self|narrator)$/.test(lowerActor)) return raw.match(/\b(?:I|we|you)\b/i)?.[0] ?? "unknown";
  if (/partner/.test(lowerActor)) return raw.match(/\b(?:my partner|he|she|they)\b/i)?.[0] ?? "unknown";
  return "unknown";
};
const predicateForms = (phrase) => {
  const [verb, ...rest] = String(phrase ?? "").split(/\s+/);
  const irregular = { be: ["be", "is", "am", "are", "was", "were", "been", "being"],
    sleep: ["sleep", "sleeps", "slept", "sleeping"], keep: ["keep", "keeps", "kept", "keeping"],
    take: ["take", "takes", "took", "taking"], find: ["find", "finds", "found", "finding"],
    buy: ["buy", "buys", "bought", "buying"], leave: ["leave", "leaves", "left", "leaving"],
    make: ["make", "makes", "made", "making"], go: ["go", "goes", "went", "going"],
    set: ["set", "sets", "setting"], stir: ["stir", "stirs", "stirred", "stirring"],
    use: ["use", "uses", "used", "using"], intend: ["intend", "intends", "intended", "intending", "meant"] };
  const base = verb.toLowerCase();
  const doubled = /^[^aeiou][aeiou][^aeiouwxy]$/.test(base) ? base + base.at(-1) : undefined;
  const forms = irregular[base] ?? [verb, `${verb}s`, `${verb}ed`, `${verb}ing`,
    ...(doubled ? [`${doubled}ed`, `${doubled}ing`] : []),
    ...(base.endsWith("e") ? [`${base.slice(0,-1)}ing`] : [])];
  return [...forms.map((form) => [form, ...rest].join(" ")), ...rest.length ? forms : []];
};
const lemmaOf = (phrase) => {
  const [verb, ...rest] = String(phrase ?? "").toLowerCase().split(/\s+/);
  const irregular = { is: "be", am: "be", are: "be", was: "be", were: "be", meant: "intend",
    slept: "sleep", kept: "keep", took: "take", found: "find", bought: "buy", left: "leave", made: "make", went: "go" };
  const normalized = irregular[verb] ?? (/ies$/.test(verb) ? verb.slice(0,-3)+"y" :
    /(?:ches|shes|sses|xes|zes)$/.test(verb) ? verb.slice(0,-2) : /s$/.test(verb) ? verb.slice(0,-1) : verb);
  return [normalized, ...rest].join(" ");
};
const sourceClause = (raw, event) => {
  let at = -1, matched = "";
  for (const form of predicateForms(event.predicate)) {
    const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    at = raw.search(new RegExp(`\\b${escaped}\\b`, "i"));
    if (at >= 0) { matched = form; break; }
  }
  if (at < 0) return raw.replace(/[.!?;“”]+/g, " ").trim();
  const left = raw.slice(0, at);
  const boundary = Math.max(...[...left.matchAll(/[,;.!?]|\b(?:but|then|while|although|because|and)\b/gi)].map((m) => m.index + m[0].length), 0);
  const right = raw.slice(at + matched.length);
  const ending = right.search(/[,;.!?]|\b(?:but|then|while|although|because)\b/i);
  return raw.slice(boundary, ending < 0 ? raw.length : at + matched.length + ending).replace(/[.!?]+$/," ").trim() || raw;
};
function adaptVerified(item) {
  if (item.events?.every((event) => event.actorSurface && event.clauseSpan && event.predicateLemma)) {
    return { raw: item.raw, events: item.events, relations: item.relations };
  }
  const events = (item.events ?? []).map((event) => {
    const modality = String(event.modality ?? "actual").toLowerCase();
    const completion = String(event.completion ?? "completed").toLowerCase();
    const polarity = String(event.polarity ?? "positive").toLowerCase();
    const negation = /negative|negat|not/.test(polarity);
    const execution = /hypothetical|conditional/.test(modality) ? "hypothetical" :
      /intend|plan|future/.test(modality) ? "intended" :
      /refus/.test(modality) ? "refused" :
      /omitted|forgot/.test(modality) ? "omitted" :
      negation ? "negated" :
      /incomplete|unconfirmed/.test(completion) ? "incomplete" : "asserted";
    const lemma = lemmaOf(event.predicate);
    const directObject = String(event.object ?? "").replace(/^speaker's\b/i, "my");
    return {
      id: event.id, type: "action", predicate: event.predicate, predicateLemma: lemma,
      actor: sourceActor(event.actor, item.raw), actorSurface: sourceActor(event.actor, item.raw),
      execution, negation, polarity: negation ? "negated" : execution === "hypothetical" ? "hypothetical" : "active",
      directObject, clauseSpan: sourceClause(item.raw, event),
      ...(event.quantity ? { quantity: typeof event.quantity === "object" ? event.quantity : { value: String(event.quantity) } } : {}),
      ...(event.duration ? { duration: String(event.duration) } : {}),
      ...(event.time ? { time: String(event.time) } : {}),
      ...(event.location ? { prepPhrase: { prep: "in", object: String(event.location) } } : {}),
      ...(event.purpose ? { purposeClause: String(event.purpose) } : {}),
      ...(event.manner ? { manner: String(event.manner) } : {}),
      ...(event.context ? { physicalState: String(event.context) } : {}),
    };
  });
  const eventIds = new Set(events.map((event) => event.id));
  const relations = (item.relations ?? []).filter((edge) => eventIds.has(edge.from) && eventIds.has(edge.to)).map((edge) => ({
    ...relationShape(edge.type), sourceEventId: edge.from, targetEventId: edge.to,
    description: edge.type,
  }));
  for (const edge of relations) {
    if (edge.type === "purpose") {
      const source = events.find((event) => event.id === edge.sourceEventId);
      const target = events.find((event) => event.id === edge.targetEventId);
      if (source && target && !source.prepPhrase) {
        source.prepPhrase = { prep: "to", object: [target.predicate, target.directObject].filter(Boolean).join(" ") };
        source.prepRole = "purpose";
      }
    }
  }
  return { raw: item.raw, events, relations };
}
const rows = items.map((item) => {
  const semantics = interpretReframeSemantics(item.raw);
  const verified = adaptVerified(item);
  const result = runUnified(item.raw, verified);
  return {
    id: item.id,
    eligible: item.eligible,
    verified,
    expectedContrast: item.expectedContrast,
    associations: semantics?.canonical?.context?.associations ?? [],
    gate: result.gate,
    stop: result.stop,
    candidates: result.candidates,
    enhanced: result.enhanced,
    knowledgeReasoning: result.knowledgeReasoning,
    pool: result.pool,
    selectionRejections: result.selectionRejections,
    sharedGraph: result.sharedGraph,
    sharedCandidates: result.sharedCandidates,
    sourceResults: result.sourceResults,
  };
});
const positive = rows.filter((row) => row.eligible);
const controls = rows.filter((row) => !row.eligible);
const metrics = {
  arm: process.env.PG_WP6_ARM,
  n: rows.length,
  positiveN: positive.length,
  controlN: controls.length,
  candidateDistribution: [0, 1, 2, 3].map((n) => rows.filter((row) => row.candidates.length === n).length),
  positiveWithCandidate: positive.filter((row) => row.candidates.length).length,
  controlsWithCandidate: controls.filter((row) => row.candidates.length).length,
  positiveWithAssociation: positive.filter((row) => row.associations.length).length,
  positiveWithPlan: positive.filter((row) => row.enhanced?.planned?.length).length,
  positiveWithOpportunity: positive.filter((row) => row.enhanced?.knowledgeReasoning?.opportunities?.length).length,
  controlsWithOpportunity: controls.filter((row) => row.enhanced?.knowledgeReasoning?.opportunities?.length).length,
  cbcgCandidates: rows.flatMap((row) => row.candidates).filter((c) => c.source === "CBCG").length,
  gtvhCandidates: rows.flatMap((row) => row.candidates).filter((c) => c.source === "GTVH").length,
};
const out = process.env.PG_WP6_OUTPUT ?? `./${metrics.arm}.json`;
fs.writeFileSync(new URL(out, import.meta.url), `${JSON.stringify(rows, null, 2)}\n`);
console.log(JSON.stringify(metrics));
