import { registerHooks } from "node:module";
import assert from "node:assert/strict";

export const mode = process.env.PG_MODE ?? "A";
const independent = ["C", "D"].includes(mode);
const variable = ["B", "D"].includes(mode);
const root = new URL("../../../../../src/lib/", import.meta.url).href;
const tones = ["gentle", "playful", "exaggerated"];
const patch = (source, previous, next) => {
  const matches = typeof previous === "string" ? source.split(previous).length - 1 : [...source.matchAll(new RegExp(previous.source, "g"))].length;
  assert.equal(matches, 1, String(previous));
  return source.replace(previous, next);
};

export function select(angles, bound, validateQuality, validateIntegrity, stage, details = {}) {
  const candidates = Object.entries(angles ?? {}).filter(([key, value]) => tones.includes(key) && value);
  const valid = [];
  for (const [key, value] of candidates) {
    const text = typeof value === "string" ? value : value.text;
    const unit = { [key]: text };
    const integrity = validateIntegrity(unit, bound, true);
    const quality = validateQuality(unit, bound, true);
    const meta = typeof value === "string" ? (details[key] ?? {}) : value;
    const candidate = { key, ...meta, text, stage, issues: [...(integrity ? [] : ["integrity"]), ...quality.issues] };
    globalThis.pgTrace?.attempts.push(candidate);
    if (!integrity || !quality.isValid) continue;
    const last = text.trim().split(/(?<=[.!?])\s+/).at(-1);
    const norm = (line) => line.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (valid.some((other) => norm(other.text) === norm(text) ||
        (independent && norm(other.text.trim().split(/(?<=[.!?])\s+/).at(-1)) === norm(last)))) continue;
    valid.push(candidate);
  }
  return valid;
}
globalThis.pgSelect = select;
globalThis.pgMin = variable ? 1 : 3;

function guard(source, file) {
  if (file === "reframe-quality-guard.ts") {
    source = patch(source, "situation: InterpretedSituation | BoundSituation\n)", "situation: InterpretedSituation | BoundSituation, individual = false\n)");
    source = patch(source, "const { gentle, playful, exaggerated } = angles;", 'const { gentle = "", playful = "", exaggerated = "" } = angles;');
    source = patch(source, "if (!gentle || !playful || !exaggerated)", "if (!individual && (!gentle || !playful || !exaggerated))");
    source = patch(source, "if (gentle === playful || playful === exaggerated || gentle === exaggerated)", "if (!individual && (gentle === playful || playful === exaggerated || gentle === exaggerated))");
    for (const [key, lo, hi] of [["g",5,30], ["p",6,35], ["e",7,40]]) {
      source = patch(source, `if (${key}Count < ${lo} || ${key}Count > ${hi})`, `if ((!individual || ${key}Count > 0) && (${key}Count < ${lo} || ${key}Count > ${hi}))`);
    }
    source = patch(source, "const aLower = angleText.toLowerCase();", "if (individual && !angleText) continue;\n      const aLower = angleText.toLowerCase();");
    for (const fn of ["isCapitalized", "hasTerminalPunctuation"]) {
      source = patch(source, `!${fn}(gentle) || !${fn}(playful) || !${fn}(exaggerated)`,
        `[gentle, playful, exaggerated].some((line) => (!individual || line) && !${fn}(line))`);
    }
  } else {
    source = patch(source, 'bound: BoundSituation\n): boolean {\n  const combined = (angles.gentle + " " + angles.playful + " " + angles.exaggerated).toLowerCase();',
      'bound: BoundSituation, individual = false\n): boolean {\n  const combined = [angles.gentle, angles.playful, angles.exaggerated].filter(Boolean).join(" ").toLowerCase();');
    source = patch(source, "if (angles.gentle === angles.playful || angles.playful === angles.exaggerated || angles.gentle === angles.exaggerated)",
      "if (!individual && (angles.gentle === angles.playful || angles.playful === angles.exaggerated || angles.gentle === angles.exaggerated))");
  }
  return source;
}

function relationship(source) {
  source = 'import { validateCandidateIntegrity } from "../pg-hkb-composer.ts";\n' + source;
  const select = 'globalThis.pgSelect(pool, bound, validateReframeQuality, validateCandidateIntegrity';
  const graphProbe = `
    const pool = Object.fromEntries(result.flatMap((angle, index) => {
      const anchors = (grounded.anchors || []).every((anchor) => angle.text.toLowerCase().includes(anchor.toLowerCase()));
      const mechanism = mechanisms[ids[index]];
      const compatible = mechanism.sens.some((level) => level === bound.sensitivity) && metaphors[grounded.families[index]];
      const allowed = ${independent} || mechanism.tones.some((tone) => tone === tones[index]);
      if (!anchors || !compatible || !allowed) globalThis.pgTrace?.blocked.push({stage: "graph", reason: !anchors ? "anchor" : !compatible ? "compatibility" : "tone", ...angle});
      return anchors && compatible && allowed ? [[tones[index], angle]] : [];
    }));
    const survivors = ${select}, "graph");
    ${mode === "A" ? "" : 'if (survivors.length >= globalThis.pgMin) return { outcome: "playful", incongruity: grounded.kind, angles: Object.fromEntries(survivors.map((angle) => [angle.key, angle])) };'}
  `;
  source = patch(source, "    if (new Set(grounded.families).size === tones.length &&", graphProbe +
    (mode === "A" ? "    if (new Set(grounded.families).size === tones.length &&" : "    if (false && new Set(grounded.families).size === tones.length &&"));
  source = patch(source, "if (!permittedTone || !mechanism.sens", "if ((!" + independent + " && !permittedTone) || !mechanism.sens");
  const linkProbe = `
  const pool = Object.fromEntries(tones.flatMap((tone, index) => {
    const angle = [gentle, playful, exaggerated][index];
    if (!angle) {
      globalThis.pgTrace?.blocked.push({stage: "link", reason: "mechanism compatibility", key: tone, mechanism: plans[tone].mechanism});
      return [];
    }
    if (sourceForm && !preservesRelationship(angle.text, kind, tone, facts.primaryAction, link.marker, facts.subsequentAction)) {
      globalThis.pgTrace?.blocked.push({stage: "link", reason: "relationship", ...angle});
      return [];
    }
    return [[tone, angle]];
  }));
  const survivors = ${select}, "link");
  ${mode === "A" ? "" : `return survivors.length >= globalThis.pgMin
    ? { outcome: "playful", incongruity, angles: Object.fromEntries(survivors.map((angle) => [angle.key, angle])) }
    : { outcome: "unavailable", reason: "Candidate plan rejected" };`}
  `;
  source = patch(source, "  if (!gentle || !playful || !exaggerated) {\n    return { outcome: \"unavailable\", reason: \"No compatible humour plan\" };", linkProbe +
    "  if (!gentle || !playful || !exaggerated) {\n    return { outcome: \"unavailable\", reason: \"No compatible humour plan\" };");
  if (mode !== "A") {
    source = patch(source, "  if (!mechanismIds.every((id) => mechanisms[id].sens.some((level) => level === bound.sensitivity))) return;", "");
    source = patch(source, "  if (observation) return { ...observation, mechanismIds: [...mechanismIds] };", `  const compatibleAngles = (angles) => Object.fromEntries(Object.entries(angles).filter(([key]) =>
      mechanisms[mechanismIds[tones.indexOf(key)]].sens.some((level) => level === bound.sensitivity)));
    if (observation) return { ...observation, angles: compatibleAngles(observation.angles), mechanismIds: [...mechanismIds] };`);
    source = patch(source, "    angles: {\n      gentle: punctuate(gentle),", "    angles: compatibleAngles({\n      gentle: punctuate(gentle),");
    source = patch(source, "      exaggerated: punctuate(exaggerated),\n    },", "      exaggerated: punctuate(exaggerated),\n    }),");
  }

  if (independent) {
    const start = source.indexOf("  const used = new Set<string>();", source.indexOf("export function generateKnowledgeAngles"));
    const end = source.indexOf("  const [gentle, playful, exaggerated] = picks;", start);
    assert.ok(start > 0 && end > start);
    source = source.slice(0,start) + `
  // Existing contrast lenses are the realizers. Construction metadata is
  // matched from the compatible pool without imposing its tone label.
  let mechanismPoolSize = 0;
  const pool = keys.flatMap((key) => {
    const construction = creativeConstructions[key];
    if (!construction || !construction.sens.some((s) => s === bound.sensitivity) ||
        !construction.pols.some((p) => p === bound.actionPolarity)) return [];
    const mechanism = creativeMechanisms[construction.mech];
    if (!mechanism || !mechanism.sens.some((s) => s === bound.sensitivity)) return [];
    if (opportunities.length && !["mech_observational_parody", "mech_harmless_personification",
      "mech_timing_anticlimax"].includes(mechanism.id)) return [];
    mechanismPoolSize++;
    if (!construction.req.every(groundedRole)) return [];
    const rank = Number(mechanism.frames.some((f) => f === bound.frameId)) * 3 +
      Number(mechanism.types.some((type) => roleTypes.has(type)));
    return [{ construction, mechanism, rank }];
  }).sort((left, right) => right.rank - left.rank);
  if (!pool.length) globalThis.pgTrace?.blocked.push({stage: "indexed", reason: mechanismPoolSize ? "construction roles" : "mechanism/opportunity"});
  const usedFamilies = new Set();
  const usedMechanisms = new Set();
  const picks = families.map((lens) => {
    const ordered = pool.map((candidate) => ({
      ...candidate, rank: candidate.rank + Number(!usedFamilies.has(candidate.construction.fam)) * 2 +
        Number(!usedMechanisms.has(candidate.mechanism.id)),
    })).sort((left, right) => right.rank - left.rank);
    const candidate = ordered.find(({ mechanism }) => mechanism.fams.some((id) => id === lens.metaphor)) ?? ordered[0];
    if (!candidate) return undefined;
    const image = metaphors[lens.metaphor]?.keys[lens.image];
    if (!image) return undefined;
    usedFamilies.add(candidate.construction.fam);
    usedMechanisms.add(candidate.mechanism.id);
    const line = lens.line(scene, image, roles);
    return { text: line.charAt(0).toUpperCase() + line.slice(1), mechanism: candidate.mechanism.id, family: lens.metaphor, construction: candidate.construction.id };
  });
` + source.slice(end);
  }
  source = patch(source, '  if (!gentle || !playful || !exaggerated) {\n    trace?.("no_compatible_delivery");', `
  const indexed = Object.fromEntries(picks.flatMap((angle, index) => angle ? [[tones[index], {
    text: angle.text, mechanism: angle.mechanism, metaphorFamily: angle.family, construction: angle.construction,
  }]] : []));
  const survivors = globalThis.pgSelect(indexed, bound, validateReframeQuality, validateCandidateIntegrity, "indexed");
  ${mode === "A" ? "" : `
  if (survivors.length < globalThis.pgMin) { trace?.("no_compatible_delivery"); return; }
  return {
    angles: Object.fromEntries(survivors.map(({key, text}) => [key, text])),
    scale: contrast,
    mechanismIds: picks.map((angle) => angle?.mechanism),
    families: picks.map((angle) => angle?.family),
    constructionIds: picks.map((angle) => angle?.construction),
  };`}
  if (!gentle || !playful || !exaggerated) {
    trace?.("no_compatible_delivery");`);
  return source;
}

function generator(source) {
  source = patch(source, 'const semantics = engineMode === "authoritative" ? interpretReframeSemantics(trimmed) : undefined;',
    'const semantics = engineMode === "authoritative" ? (globalThis.pgSemanticOverride?.text === trimmed ? globalThis.pgSemanticOverride.semantics : interpretReframeSemantics(trimmed)) : undefined;');
  source = patch(source, "  const bound = semantics?.bound || bindSituation(trimmed);", `  const bound = semantics?.bound || bindSituation(trimmed);
  if (globalThis.pgTrace) {
    globalThis.pgTrace.resolver = bound.outcomeType;
    globalThis.pgTrace.root = semantics?.canonical?.groundedEvent;
    globalThis.pgTrace.link = semantics?.explicitLink;
  }`);
  source = patch(source, `  const valid = (angles: Record<ReframeToneKey, string>) => {`, `
  let selected = [];
  const valid = (angles: Record<ReframeToneKey, string>, stage = "rollback", meta = {}) => {
    selected = globalThis.pgSelect(angles, bound, validateReframeQuality, validateCandidateIntegrity, stage, meta);
    if (${mode !== "A"} && engineMode === "authoritative") {
      if (selected.length < globalThis.pgMin) trace?.("individual_or_count_rejection");
      return selected.length >= globalThis.pgMin;
    }`);
  source = patch(source, "        const angles = { gentle: gentle.text, playful: playful.text, exaggerated: exaggerated.text };\n        if (valid(angles)) {",
    `        const angles = Object.fromEntries(Object.entries(relationship.angles).map(([key, angle]) => [key, angle.text]));
        if (valid(angles, "relationship", relationship.angles)) {`);
  source = patch(source, "[gentle.metaphorFamily, playful.metaphorFamily, exaggerated.metaphorFamily]", "Object.values(relationship.angles).map((angle) => angle.metaphorFamily)");
  source = patch(source, "[gentle.mechanism, playful.mechanism, exaggerated.mechanism]", "Object.values(relationship.angles).map((angle) => angle.mechanism)");
  source = patch(source, "      if (valid(angles)) {\n        return {", `      if (valid(angles, "factual", Object.fromEntries(
        ["gentle", "playful", "exaggerated"].map((key) => [key, {
          mechanism: angles.provenance.logicalMechanism, opposition: angles.provenance.scriptOpposition,
          construction: "gtvh_symbolic_composition",
        }])))) {
        return {`);
  source = patch(source, "    const validatedScalar = scalar && valid(scalar.angles) ? scalar : undefined;", `
    const planMeta = (plan, kind) => Object.fromEntries(
      ["gentle", "playful", "exaggerated"].map((key, i) => [key, {
        mechanism: plan.mechanismIds[i], metaphorFamily: plan.families[i],
        construction: plan.constructionIds?.[i] ?? kind,
      }]));
    const validatedScalar = scalar && valid(scalar.angles, "scalar", planMeta(scalar, "gtvh_scalar_composition")) ? scalar : undefined;`);
  source = patch(source, "creative && valid(creative.angles) ?", 'creative && valid(creative.angles, "indexed-final", planMeta(creative, "gtvh_indexed_composition")) ?');
  for (const [previous, stage] of [
    ["angles: labelAngles(angles),\n            bound,", "relationship"],
    ["angles: labelAngles(angles),\n          bound,", "factual"],
    ["angles: labelAngles(plan.angles),\n        bound,", "scalar-or-indexed"],
  ]) {
    const original = stage === "scalar-or-indexed" ? "plan.angles" : "angles";
    const output = mode === "A" ? `labelAngles(${original})` :
      `Object.fromEntries(selected.map(({ key, text }, index) => [${independent} ? String(index + 1) : key, { text }]))`;
    source = patch(source, previous, `angles: (globalThis.pgTrace && (globalThis.pgTrace.selected = selected), ${output}),\n        bound,`);
  }
  return source;
}

registerHooks({
  load(url, context, next) {
    const loaded = next(url, context);
    if (!url.startsWith(root)) return loaded;
    const file = url.split("/").at(-1);
    if (file === "reframe-quality-guard.ts" || file === "pg-hkb-composer.ts") {
      return { ...loaded, source: guard(String(loaded.source), file) };
    }
    if (file === "relationship-experiment.ts") return { ...loaded, source: relationship(String(loaded.source)) };
    if (file === "reframe-generator.ts") return { ...loaded, source: generator(String(loaded.source)) };
    return loaded;
  },
});
