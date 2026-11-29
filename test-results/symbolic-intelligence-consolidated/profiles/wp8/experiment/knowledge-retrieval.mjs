import { RUNTIME_KNOWLEDGE_BUNDLE as bundle } from "../../../../../src/lib/compiled-knowledge-data.ts";

const relationTypes = new Set(["used_for", "used_in", "has_state", "part_of", "compatible_target", "associated_with"]);
const normalize = (value) => String(value ?? "").toLowerCase().replace(/[^\p{L}\p{N}' -]+/gu, " ").trim();
const singular = (word) => word.endsWith("ies") ? `${word.slice(0, -3)}y` :
  word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;

/** Retrieve indexed outgoing facts for explicit entity roles only. Retrieval is
 * evidence, never a claim that the event is comic or that an edge applies. */
export function retrieveIndexedKnowledge(graph) {
  const { concepts } = bundle.entities;
  const { rels, types } = bundle.tables;
  const byId = new Map();
  const trace = [];
  for (const event of graph?.events ?? []) {
    const roles = [
      ["actor", event.actorSurface],
      ["object", event.directObject],
      ["location", event.prepPhrase?.object],
    ].filter(([, value]) => typeof value === "string" && value.trim());
    for (const [role, value] of roles) {
      const words = normalize(value).split(/\s+/).filter(Boolean);
      const head = singular(words.at(-1) ?? "");
      const candidates = [...new Set([normalize(value), head])].filter(Boolean);
      let conceptMatches = 0;
      let relationshipMatches = 0;
      for (const candidate of candidates) {
        const ids = bundle.indexes.lexical[candidate] ?? [];
        for (const sourceIdx of ids) {
          const source = concepts[sourceIdx];
          if (!source) continue;
          conceptMatches++;
          const outgoing = bundle.indexes.relationsFrom[String(sourceIdx)] ?? [];
          for (const [relationIdx, targetIdx] of outgoing) {
            const relation = rels[relationIdx];
            if (!relationTypes.has(relation)) continue;
            const target = concepts[targetIdx];
            if (!target) continue;
            const key = `${event.id}|${role}|${sourceIdx}|${relationIdx}|${targetIdx}`;
            if (byId.has(key)) continue;
            const fact = {
              evidence: "knowledge", eventId: event.id, groundedRole: role,
              mention: source[0], concept: target[0], relation,
              sourceConcept: source[0], sourceIdx, targetIdx,
              sourceType: types[source[1]] ?? "unknown",
            };
            byId.set(key, fact);
            relationshipMatches++;
            trace.push({ eventId: event.id, role, lookup: candidate, result: "retrieved",
              relation, source: source[0], target: target[0] });
          }
        }
      }
      if (!conceptMatches) trace.push({ eventId: event.id, role, lookup: candidates[0] ?? "", result: "no_indexed_concept" });
      else if (!relationshipMatches) trace.push({ eventId: event.id, role, lookup: candidates[0] ?? "", result: "concept_without_supported_outgoing_relation", conceptMatches });
    }
  }
  return { associations: [...byId.values()], trace };
}

export const knowledgeInventory = () => ({
  concepts: bundle.entities.concepts.length,
  relationships: Object.values(bundle.indexes.relationsFrom).reduce((sum, edges) => sum + edges.length, 0),
});
