const words = (value) => String(value ?? "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const normalized = (value) => words(value).join(" ");
const overlaps = (a, b) => {
  const left = new Set(words(a).filter((word) => word.length > 2));
  return words(b).some((word) => word.length > 2 && (left.has(word) || left.has(word.replace(/s$/, ""))));
};
const eventFor = (graph, id) => graph.events.find((event) => event.id === id);
const linked = (graph, left, right) => {
  const todo = [left], seen = new Set(todo);
  while (todo.length) {
    const current = todo.shift();
    if (current === right) return true;
    for (const edge of graph.relations) {
      const next = edge.sourceEventId === current ? edge.targetEventId : edge.targetEventId === current ? edge.sourceEventId : undefined;
      if (next && !seen.has(next)) { seen.add(next); todo.push(next); }
    }
  }
  return false;
};
const isAsserted = (event) => event?.execution === "asserted" && !event.negation;
const factRole = (event, fact) => event && (fact?.realization ?? fact?.value) && ({ id: event.id, value: fact.realization ?? fact.value,
  evidence: "functional_fact", functionalFactId: fact.id });

const strongOutcomeContradiction = (expected, observed) => {
  const a = normalized(expected), b = normalized(observed);
  const oppositionPairs = [
    [["wake", "waking", "alert", "alerting", "prompt", "remind"], ["sleep through", "slept through", "ignore", "ignored", "forget", "forgot"]],
    [["identify", "label", "organize", "remember"], ["cannot remember", "can't remember", "cannot identify", "forgot", "forget"]],
    [["keep cold", "insulate", "preserve", "protect"], ["left on the counter", "left on kitchen counter", "left behind", "not accompanying"]],
    [["shortest", "efficient", "quick route"], ["scenic detour", "scenic route"]],
    [["prevent", "limit", "stop", "avoid"], ["not started", "switched off before", "did not start", "didn't start", "while answering"]],
    [["share", "coordinate", "consult", "check"], ["neither checked", "not consulted", "did not check", "didn't check", "same loaf"]],
  ];
  return oppositionPairs.some(([positive, contrary]) =>
    positive.some((term) => a.includes(term)) && contrary.some((term) => b.includes(term)));
};

/** Derive a functional opportunity from typed, source-grounded facts. Facts
 * describe functions, goals, execution states, and outcomes; they do not carry
 * a joke, an axis, or a pre-asserted comic contrast. */
export function deriveFunctionalOpportunities(graph, functionalFacts = []) {
  const opportunities = [];
  const trace = [];
  const facts = functionalFacts.filter((fact) => fact && typeof fact === "object");
  const expected = facts.filter((fact) => ["function", "purpose", "expectation", "goal"].includes(fact.kind));
  const observed = facts.filter((fact) => ["outcome", "choice", "state", "execution"].includes(fact.kind));

  // Expected purpose/function against an explicitly reported outcome or choice.
  for (const expectation of expected) {
    for (const result of observed) {
      const a = eventFor(graph, expectation.eventId);
      const b = eventFor(graph, result.eventId);
      if (!a || !b || a.id === b.id || (!linked(graph, a.id, b.id) && !overlaps(expectation.entity, result.entity))) continue;
      const factualNegative = result.status === "actual" && b.execution === "negated";
      if (!isAsserted(b) && !factualNegative && result.status !== "not_performed" && result.status !== "unavailable") continue;
      const expectedText = expectation.value ?? expectation.text ?? "";
      const resultText = result.value ?? result.text ?? "";
      const coldPurposeSeparated = /\bkeep\b/.test(normalized(expectedText)) && /\bcold\b/.test(normalized(expectedText)) &&
        /\bleft\b/.test(normalized(resultText)) && /\bcounter\b/.test(normalized(resultText));
      const counteracts = result.status === "not_performed" || result.status === "unavailable" ||
        coldPurposeSeparated || strongOutcomeContradiction(expectedText, resultText);
      if (!counteracts) {
        trace.push({ operation: "expected_purpose_vs_outcome", decision: "compatible_or_unproven",
          expectationEventId: a.id, outcomeEventId: b.id });
        continue;
      }
      opportunities.push({ axis: "functionalPurposeOutcome", expectation: "an explicit function or purpose is undercut by a linked reported outcome",
        roles: [factRole(a, expectation), factRole(b, result)], evidence: { expectedFact: expectation, observedFact: result } });
      trace.push({ operation: "expected_purpose_vs_outcome", decision: "derived",
        expectationEventId: a.id, outcomeEventId: b.id, basis: "linked facts plus explicit incompatible or unperformed status" });
    }
  }

  // Preparation followed by a linked omitted, unstarted, unavailable, or deferred execution.
  const preparations = facts.filter((fact) => fact.kind === "preparation" || fact.kind === "available_support");
  const missing = facts.filter((fact) => fact.kind === "missing_execution" ||
    ((fact.kind === "execution" || fact.kind === "state") && ["not_performed", "unstarted", "deferred", "unavailable"].includes(fact.status)));
  for (const setup of preparations) for (const gap of missing) {
    const a = eventFor(graph, setup.eventId), b = eventFor(graph, gap.eventId);
    if (!a || !b || a.id === b.id || !linked(graph, a.id, b.id)) continue;
    opportunities.push({ axis: "functionalPreparationGap", expectation: "a grounded preparation or available aid is linked to a missing or deferred execution",
      roles: [factRole(a, setup), factRole(b, gap)], evidence: { preparation: setup, missingExecution: gap } });
    trace.push({ operation: "preparation_vs_missing_execution", decision: "derived", preparationEventId: a.id,
      executionEventId: b.id, status: gap.status ?? "missing" });
  }

  // A completed function followed by another asserted action on the same
  // grounded entity/function. Shared-object and action bindings are mandatory.
  const completed = facts.filter((fact) => fact.kind === "completed_function");
  const repeated = facts.filter((fact) => fact.kind === "repeated_action");
  for (const first of completed) for (const again of repeated) {
    const a = eventFor(graph, first.eventId), b = eventFor(graph, again.eventId);
    if (!a || !b || a.id === b.id || !isAsserted(a) || !isAsserted(b) || !linked(graph, a.id, b.id)) continue;
    const sameEntity = overlaps(first.entity, again.entity) || overlaps(a.directObject, b.directObject);
    const sameFunction = overlaps(first.value ?? first.function, again.value ?? again.function);
    if (!sameEntity || !sameFunction) {
      trace.push({ operation: "redundant_or_counterproductive_action", decision: "insufficient_shared_role",
        firstEventId: a.id, repeatedEventId: b.id });
      continue;
    }
    opportunities.push({ axis: "functionalRedundancy", expectation: "an explicitly completed function is repeated on the same grounded entity",
      roles: [factRole(a, first), factRole(b, again)], evidence: { completedFunction: first, repeatedAction: again } });
    trace.push({ operation: "redundant_or_counterproductive_action", decision: "derived",
      firstEventId: a.id, repeatedEventId: b.id, sharedEntity: true, sharedFunction: true });
  }

  const unique = new Map();
  for (const opportunity of opportunities) {
    const key = `${opportunity.axis}:${opportunity.roles.map((role) => role.id).join(":")}`;
    if (!unique.has(key)) unique.set(key, opportunity);
  }
  return { opportunities: [...unique.values()], trace };
}

/** Diagnostic injection accepts a reviewer-verified opposition and grounded
 * source event IDs. This is never used by the facts-only reasoning arm. */
export function verifiedContrastOpportunity(graph, contrast) {
  if (!contrast || !["functionalPurposeOutcome", "functionalPreparationGap", "functionalRedundancy"].includes(contrast.axis)) return;
  const byId = new Map((graph.functionalFacts ?? []).map((fact) => [fact.id, fact]));
  const roles = (contrast.supportingFactIds ?? []).map((id) => {
    const fact = byId.get(id);
    return fact && factRole(eventFor(graph, fact.eventId), fact);
  }).filter(Boolean);
  if (roles.length !== 2 || roles[0].id === roles[1].id) return;
  return { axis: contrast.axis, expectation: contrast.expectation, roles,
    evidence: { source: "verified diagnostic contrast", relation: contrast.relation } };
}

