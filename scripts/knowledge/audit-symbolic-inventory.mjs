import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getIndexedPredicateCandidates } from "../../src/lib/semantic-parser.ts";
import { RUNTIME_KNOWLEDGE_BUNDLE as runtime } from "../../src/lib/compiled-knowledge-data.ts";

const directory = process.argv[2] || "test-results/pg-maturity";
const label = process.argv[3] || "baseline";
const load = (name) => JSON.parse(readFileSync(name, "utf8"));
const source = (name) => load(`knowledge/${name}.json`);
const jsonBundle = source("compiled/runtime_knowledge_bundle");
const concepts = source("concepts/concepts");
const senses = source("lexical/word_senses");
const frames = source("semantic-frames/frames");
const families = source("mvp-coverage/supported-situations");
const categories = source("mvp-coverage/categories");
const edges = source("relationships/relationships");
const mechanisms = source("humor/mechanisms/mechanisms");
const metaphors = source("humor/metaphor-families/metaphor-families");
const constructions = source("humor/constructions/constructions");
const errors = [];
const check = (ok, kind, ...details) => { if (!ok) errors.push({ kind, details }); };
for (const [name, entries] of Object.entries({ concepts, senses, frames, families, categories, edges, mechanisms, metaphors, constructions })) {
  check(entries.length === new Set(entries.map(({ id }) => id)).size, "duplicate_id", name);
}
const { indexes, tables, entities } = runtime;
const ranges = (n, array) => Number.isInteger(n) && n >= 0 && n < array.length;
const isAction = (id) => ["action", "behavior"].includes(tables.types[entities.concepts[id]?.[1]]);
const byId = new Map(concepts.map(({ id }, index) => [id, index]));
const sourceForms = new Map();
const unindexed = [];
let cappedMappings = 0;
const lostActions = [];
for (const [i, concept] of concepts.entries()) {
  const { canonicalName, conceptType, sourceIds, domainIds } = concept;
  const entry = entities.concepts[i];
  check(entry?.[0] === canonicalName && tables.types[entry?.[1]] === conceptType, "compiled_concept_mismatch", concept.id);
  check(JSON.stringify(entry?.[2]?.map((d) => tables.domains[d])) === JSON.stringify(domainIds || []), "compiled_domain_mismatch", concept.id);
  check(JSON.stringify(entry?.[3]?.map((s) => tables.sources[s])) === JSON.stringify(sourceIds || []), "compiled_source_mismatch", concept.id);
  const forms = [...new Set([canonicalName, ...concept.synonyms || [], ...concept.inflections || []].map((term) => term.toLowerCase().trim()).filter((term) => term.length > 1))];
  let accessible = false;
  for (const term of forms) {
    if (!sourceForms.has(term)) sourceForms.set(term, new Set());
    sourceForms.get(term).add(i);
    if (indexes.lexical[term]?.includes(i) || indexes.predicateOverflow[term]?.includes(i)) accessible = true;
    else if (indexes.lexical[term]?.length === 6) cappedMappings++;
    else check(false, "missing_lexical_mapping", concept.id, term);
  }
  if (!accessible) unindexed.push(concept.id);
  if (isAction(i) && !forms.some((term) => getIndexedPredicateCandidates(term).some((candidate) => candidate.conceptId === `cidx_${i}`))) {
    lostActions.push(concept.id);
  }
}
for (const [term, indexesForForm] of Object.entries(indexes.lexical)) {
  check(indexesForForm.length === new Set(indexesForForm).size && indexesForForm.length <= 6, "lexical_cap", term);
  for (const i of indexesForForm) check(ranges(i, entities.concepts) && sourceForms.get(term)?.has(i), "bad_lexical_reference", term, i);
}
for (const [term, ids] of Object.entries(indexes.predicateOverflow)) {
  check(ids.length === new Set(ids).size && indexes.lexical[term]?.length === 6, "invalid_predicate_overflow", term);
  for (const i of ids) check(isAction(i) && sourceForms.get(term)?.has(i) && !indexes.lexical[term]?.includes(i), "bad_predicate_reference", term, i);
}
const verbnetMismatches = Object.entries(indexes.verbnetByVerb).filter(([form, classId]) =>
  !ranges(classId, tables.verbnet) || !getIndexedPredicateCandidates(form).some((candidate) => candidate.source === "verbnet"));
const verbnetFrameGaps = tables.verbnet.filter(({ f }) => !Object.hasOwn(entities.frames, f)).map(({ c, f }) => ({ c, f }));
const expectedEdges = new Map();
for (const edge of edges) {
  const key = [byId.get(edge.sourceConceptId), tables.rels.indexOf(edge.relationType), byId.get(edge.targetConceptId)].join(":");
  expectedEdges.set(key, (expectedEdges.get(key) || 0) + 1);
}
for (const [from, outgoing] of Object.entries(indexes.relationsFrom)) {
  for (const [relation, to] of outgoing) {
    const key = [from, relation, to].join(":");
    check(ranges(Number(from), entities.concepts) && ranges(to, entities.concepts) && ranges(relation, tables.rels) && expectedEdges.get(key) > 0,
      "bad_relationship_reference", key);
    expectedEdges.set(key, (expectedEdges.get(key) || 0) - 1);
  }
}
check([...expectedEdges.values()].every((count) => count === 0), "missing_compiled_relationship");
const senseLinks = senses.map((sense) => ({
  id: sense.id,
  sameSourceId: byId.has(sense.id),
  indexed: Boolean(indexes.lexical[sense.lemma.toLowerCase()]?.length),
  matchingTypeIds: (indexes.lexical[sense.lemma.toLowerCase()] || []).filter((id) =>
    tables.types[entities.concepts[id][1]] === sense.conceptType),
}));
for (const { id, p, alts, d } of Object.values(entities.frames)) {
  if (p) check(Object.hasOwn(entities.frames, p), "bad_parent_reference", id, p);
  for (const alternative of alts) check(Object.hasOwn(entities.frames, alternative), "bad_frame_alternative", id, alternative);
  for (const domain of d) check(indexes.framesByDomain[domain]?.includes(id), "unretrievable_frame", id, domain);
}
for (const [domain, ids] of Object.entries(indexes.framesByDomain)) {
  for (const id of ids) check(entities.frames[id]?.d.includes(domain), "misindexed_frame", id, domain);
}
const roles = new Set(["target", "location", "context", "device", "beverage", "additive"]);
const mechanismUse = new Set();
const metaphorUse = new Set();
for (const m of Object.values(entities.mechanisms)) {
  for (const mf of m.fams) {
    check(Object.hasOwn(entities.metaphors, mf), "bad_metaphor_reference", m.id, mf);
    if (Object.hasOwn(entities.metaphors, mf)) metaphorUse.add(mf);
  }
  for (const f of m.frames) check(Object.hasOwn(entities.frames, f), "bad_mechanism_frame", m.id, f);
  for (const t of m.types) check(tables.types.includes(t), "bad_mechanism_type", m.id, t);
}
const requiredRoleGaps = [];
const toneDifferences = [];
const singleToneFamilies = [];
const familyRoleGaps = [];
for (const c of Object.values(entities.constructions)) {
  const retrievable = indexes.constructionsByOpportunity[c.opp]?.includes(c.id) ?? false;
  check(retrievable !== Boolean(c.reflectionOnly), "construction_delivery_index", c.id);
  if (c.reflectionOnly) check(c.sens.every((level) => ["boundary_concern", "serious_unsafe"].includes(level)), "invalid_reflection_sensitivity", c.id);
  const m = entities.mechanisms[c.mech];
  check(m, "missing_construction_mechanism", c.id, c.mech);
  if (m) {
    mechanismUse.add(m.id);
    if (!m.tones.includes(c.t)) toneDifferences.push(c.id);
    if (!c.reflectionOnly) check(c.sens.every((level) => m.sens.includes(level)), "incompatible_sensitivity", c.id);
  }
  for (const role of c.req) check(roles.has(role), "unknown_required_role", c.id, role);
  const undeclared = [...new Set([...c.tmpl.matchAll(/\{([a-z_]+)\}/g)].map((match) => match[1]))].filter((role) => !c.req.includes(role));
  if (undeclared.length) requiredRoleGaps.push({ id: c.id, undeclared });
}
for (const [opportunity, ids] of Object.entries(indexes.constructionsByOpportunity)) {
  for (const id of ids) check(entities.constructions[id]?.opp === opportunity, "misindexed_construction", id, opportunity);
}
for (const family of families) {
  check(categories.some(({ num }) => num === family.cat), "bad_family_category", family.id);
  check(Object.hasOwn(entities.frames, family.frame), "bad_family_frame", family.id, family.frame);
  const retrieved = (indexes.constructionsByOpportunity[family.opp] || []).map((id) => entities.constructions[id]);
  check(retrieved.length, "missing_family_construction", family.id, family.opp);
  const tones = new Set(retrieved.filter((item) => Object.hasOwn(entities.mechanisms, item.mech) &&
    item.pols.some((polarity) => family.pols.includes(polarity))).map(({ t }) => t));
  if (tones.size < 3) singleToneFamilies.push({ id: family.id, tones: [...tones] });
  const sourceFrame = frames.find((frame) => frame.id === family.frame);
  const declared = new Set(sourceFrame?.roles.map(({ id }) => id));
  const additionalRoles = [...new Set(retrieved.flatMap(({ req }) => req).filter((role) => !declared.has(role)))];
  if (additionalRoles.length) familyRoleGaps.push({ id: family.id, additionalRoles });
}
const recompiledPath = process.argv[4];
const compiled = recompiledPath ? load(recompiledPath) : undefined;
const normalized = ({ compiledAt, ...content }) => JSON.stringify(content);
const reproduced = compiled ? normalized(compiled) === normalized(jsonBundle) : null;
const runtimeMatches = normalized(runtime) === normalized(jsonBundle);
const runtimeOverrides = Object.values(runtime.entities.constructions).filter((entry) =>
  JSON.stringify(entry) !== JSON.stringify(jsonBundle.entities.constructions[entry.id])).map(({ id }) => id);
const record = {
  inventory: runtime.summary, categories: categories.length, families: families.length,
  indexedActionOrBehaviorForms: Object.values(indexes.lexical).filter((ids) => ids.some(isAction)).length,
  cappedMappings, unindexed, lostActions, senseLinks, verbnetMismatches, verbnetFrameGaps,
  requiredRoleGaps, toneDifferences, singleToneFamilies, familyRoleGaps,
  mechanismsWithoutConstructions: Object.keys(entities.mechanisms).filter((id) => !mechanismUse.has(id)),
  metaphorsWithoutMechanismLinks: Object.keys(entities.metaphors).filter((id) => !metaphorUse.has(id)),
  reproduced, runtimeMatches, runtimeOverrides, errors,
};
mkdirSync(directory, { recursive: true });
writeFileSync(join(directory, `${label}-inventory.json`), JSON.stringify(record, null, 2) + "\n");
console.log(JSON.stringify({ ...runtime.summary, cappedMappings, unindexed: unindexed.length, lostActions: lostActions.length,
  verbnetFrameGaps: verbnetFrameGaps.length, reproduced, runtimeMatches, errors: errors.length }));
