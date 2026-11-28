import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReframeMetadata } from "./semantic-classifier.ts";
import { interpretSituation, type InterpretedSituation } from "./situation-interpreter.ts";
import { composeAngles } from "./tone-composer.ts";
import { validateReframeQuality } from "./reframe-quality-guard.ts";
import { bindSituation, type BoundSituation } from "./knowledge-resolver.ts";
import { validateCandidateIntegrity, type CandidateProvenance } from "./pg-hkb-composer.ts";
import { extractSystemicGtvhSituation, projectGroundedFactualProposition } from "./gtvh/systemic_semantic_parser.ts";
import { generateSymbolicGtvh } from "./gtvh/symbolic_gtvh_generator.ts";
import { generateKnowledgeAngles, generateRelationshipExperiment, generateScalarAngles } from "./gtvh/relationship-experiment.ts";
import { parseToCanonicalSemantics } from "./semantic-parser.ts";

export type EngineMode = "authoritative" | "legacy_rollback";
export const AUTHORITATIVE_ENGINE_MODE: EngineMode = "authoritative";
export const USE_KNOWLEDGE_RESOLVER = true;

export type ReframeToneKey = "gentle" | "playful" | "exaggerated";

export interface ReframeAngle {
  toneLabel: string;
  icon: string;
  text: string;
}

export type ReframeAngles = Record<ReframeToneKey, ReframeAngle>;

export type ReframeOutcomeType =
  | "playful_angles"
  | "clarification_needed"
  | "respectful_reflection"
  | "understood_unavailable_humor"
  | "unsupported_continuation";

export type UnavailableHumorReason =
  | "meaning_unclear"
  | "humor_not_covered"
  | "humor_inappropriate"
  | "clarification_exhausted";

export interface ReframeOutcome {
  type: ReframeOutcomeType;
  unavailableReason?: UnavailableHumorReason;
  angles?: ReframeAngles;
  clarificationMessage?: string;
  reflectionMessage?: string;
  continuationTitle?: string;
  continuationBody?: string;
  situation?: InterpretedSituation;
  boundSituation?: BoundSituation;
  provenance?: CandidateProvenance;
}

export interface GenerateLighterAnglesInput {
  text: string;
  seedModifier?: number;
  mode?: "local_only" | "hybrid";
  engineMode?: EngineMode;
}

export interface GenerateLighterAnglesResult {
  angles: ReframeAngles;
  source: "provider" | "local_semantic" | "universal_fallback" | "local_compositional";
  enginePath?: "knowledge_enriched" | "legacy_rollback";
  metadata?: ReframeMetadata;
  outcome?: ReframeOutcome;
  provenance?: CandidateProvenance;
}

/**
 * Determines the Stage 2 outcome honoring universal safety & clarification rules.
 */
export function determineReframeOutcome(
  situationOrBound: InterpretedSituation | BoundSituation | undefined,
  angles: ReframeAngles,
  boundOverride?: BoundSituation,
  provenance?: CandidateProvenance
): ReframeOutcome {
  const bound = boundOverride || (situationOrBound && "resolutionLevel" in situationOrBound ? situationOrBound : undefined);
  const sit = situationOrBound && !("resolutionLevel" in situationOrBound) ? situationOrBound : undefined;

  if (
    sit?.sensitivity === "serious" ||
    sit?.sensitivity === "boundary" ||
    bound?.outcomeType === "respectful_reflection"
  ) {
    return {
      type: "respectful_reflection",
      unavailableReason: "humor_inappropriate",
      reflectionMessage:
        "Not every moment needs a lighter angle. Some things deserve to be taken seriously. You can leave this as a private reflection if that feels right.",
      angles,
      situation: sit,
      boundSituation: bound,
      provenance,
    };
  }

  // Understood situation but humor coverage is not available
  if (bound?.outcomeType === "understood_unavailable_humor" ||
      (bound?.outcomeType === "clarification_needed" && bound.diagnostic.generalFailureCategory === "unsupported_construction")) {
    return {
      type: "understood_unavailable_humor",
      unavailableReason: "humor_not_covered",
      continuationTitle: "Let's leave this one as it is.",
      continuationBody: "We don't have a lighter angle that quite fits this moment yet.",
      angles,
      situation: sit,
      boundSituation: bound,
      provenance,
    };
  }

  if (sit?.ambiguity || bound?.outcomeType === "clarification_needed") {
    return {
      type: "clarification_needed",
      unavailableReason: "meaning_unclear",
      clarificationMessage:
        bound?.clarificationMessage ||
        (sit as any)?.clarificationPrompt ||
        "A little more context? If you'd like, add a small detail and we'll see if there's a lighter side to it.",
      angles,
      situation: sit,
      boundSituation: bound,
      provenance,
    };
  }
  if (!bound && !sit) {
    return { type: "clarification_needed", unavailableReason: "meaning_unclear", angles };
  }
  return {
    type: "playful_angles",
    angles,
    situation: sit,
    boundSituation: bound,
    provenance,
  };
}

function labelAngles(angles: Record<ReframeToneKey, string>): ReframeAngles {
  return {
    gentle: { toneLabel: "Gentle and cute", icon: "🌱", text: angles.gentle },
    playful: { toneLabel: "More playful", icon: "🎭", text: angles.playful },
    exaggerated: { toneLabel: "Slightly exaggerated", icon: "📢", text: angles.exaggerated },
  };
}

function nonPlayfulAngles(bound?: BoundSituation): ReframeAngles {
  if (bound?.outcomeType === "respectful_reflection") {
    return labelAngles({
      gentle: "Your safety and comfort matter. You can keep this as a private reflection.",
      playful: "You can give yourself time and space to reflect.",
      exaggerated: "You can take this seriously and decide what feels right for you.",
    });
  }
  if (bound?.outcomeType === "understood_unavailable_humor" ||
      bound?.diagnostic.generalFailureCategory === "unsupported_construction") {
    return labelAngles({
      gentle: "We don't have a lighter angle that fits this moment.",
      playful: "You can keep the original wording.",
      exaggerated: "It's okay to leave this moment as it is.",
    });
  }
  return labelAngles({
    gentle: bound?.clarificationMessage || "A little more context could help us understand what happened.",
    playful: "Adding one or two extra words will help avoid guessing the wrong angle.",
    exaggerated: "You can add a detail or keep the original wording.",
  });
}

/** Exposes the production semantic path without invoking a humor composer. */
export function interpretReframeSemantics(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  const resolved = bindSituation(trimmed);
  if (resolved.outcomeType === "respectful_reflection" ||
      resolved.sensitivity === "boundary_concern" || resolved.sensitivity === "serious_unsafe") {
    return { bound: resolved };
  }

  // A domain or humor classification is not a prerequisite for parsing
  // source facts. Explicit denials retain the resolver's non-event handling.
  if (resolved.diagnostic.explicitNonOccurrence) {
    return { bound: resolved };
  }
  const actionHints = new Set(resolved.allConcepts.flatMap((concept) =>
    concept.conceptType === "action" || concept.conceptType === "behavior" ? [concept.surfaceText] : [],
  ));
  const canonical = parseToCanonicalSemantics(trimmed, actionHints, resolved);
  const event = canonical.groundedEvent;
  const grounded = event && !event.negation && Boolean(event.actorSurface);
  const unresolvedDomain = ["known_entity_unknown_behavior", "unclear_relationship", "uninterpretable_input"]
    .includes(resolved.diagnostic.generalFailureCategory);
  const understood = resolved.outcomeType === "clarification_needed" && unresolvedDomain && grounded;
  const bound: BoundSituation = event ? {
    ...resolved,
    groundedEvent: event,
    outcomeType: understood ? "understood_unavailable_humor" : resolved.outcomeType,
    clarificationMessage: understood ? undefined : resolved.clarificationMessage,
    diagnostic: understood ? { ...resolved.diagnostic, clarificationRequested: false } : resolved.diagnostic,
  } : resolved;
  const explicitLink = canonical.events[0]?.sourceForm ? canonical.relations[0] : undefined;
  const proposition = explicitLink && event
    ? {
      ...projectGroundedFactualProposition(event),
      relatedEvent: canonical.events.find(({ id }) => id === explicitLink.targetEventId),
      eventRelationship: explicitLink,
    }
    : resolved.outcomeType === "playful_angles" && !explicitLink
      ? extractSystemicGtvhSituation(trimmed, resolved, event)
      : event ? projectGroundedFactualProposition(event) : undefined;
  return { bound, canonical, explicitLink, proposition: proposition ? { ...proposition, context: canonical.context, events: canonical.events, relations: canonical.relations } : undefined };
}

export function generateAuthoritativeDetails(
  text: string,
  seedModifier: number = 0,
  engineMode: EngineMode = AUTHORITATIVE_ENGINE_MODE,
  trace?: (stage: string) => void,
): {
  angles: ReframeAngles;
  bound?: BoundSituation;
  legacySituation?: InterpretedSituation;
  provenance?: CandidateProvenance;
  enginePath: "knowledge_enriched" | "legacy_rollback";
} {
  const trimmed = text.trim();
  const enginePath = engineMode === "legacy_rollback" ? "legacy_rollback" : "knowledge_enriched";
  if (!trimmed) return { angles: nonPlayfulAngles(), enginePath };

  const semantics = engineMode === "authoritative" ? interpretReframeSemantics(trimmed) : undefined;
  const bound = semantics?.bound || bindSituation(trimmed);
  if (bound.outcomeType !== "playful_angles") {
    trace?.(bound.outcomeType);
    return { angles: nonPlayfulAngles(bound), bound, enginePath };
  }

  const valid = (angles: Record<ReframeToneKey, string>) => {
    if (!validateCandidateIntegrity(angles, bound)) {
      trace?.("integrity_rejection");
      return false;
    }
    if (!validateReframeQuality(angles, bound).isValid) {
      trace?.("quality_rejection");
      return false;
    }
    return true;
  };

  if (engineMode === "legacy_rollback") {
    const legacySituation = interpretSituation(trimmed);
    if (!legacySituation.ambiguity && legacySituation.sensitivity !== "serious" &&
        legacySituation.sensitivity !== "boundary") {
      const angles = composeAngles(legacySituation, seedModifier);
      if (valid(angles)) return { angles: labelAngles(angles), bound, legacySituation, enginePath };
    }
  } else {
    const { canonical, explicitLink, proposition: factual } = semantics || {};
    // The omitted adjunct remains in the authoritative graph. Legacy
    // realization can still inspect the complete source for quiet activities.
    const adjunct = explicitLink?.marker.toLowerCase() === "without";
    const proposition = adjunct ? extractSystemicGtvhSituation(trimmed, bound) : factual;
    let backgroundOnly = false;
    if (canonical) {
      const relationship = generateRelationshipExperiment(canonical, bound, Boolean(explicitLink));
      if (explicitLink && relationship.outcome === "unavailable") trace?.("no_relationship_plan");
      if (relationship?.outcome === "playful") {
        const { gentle, playful, exaggerated } = relationship.angles;
        const angles = { gentle: gentle.text, playful: playful.text, exaggerated: exaggerated.text };
        if (valid(angles)) {
          return {
            angles: labelAngles(angles),
            bound,
            provenance: {
              frameId: bound.frameId,
              frameName: bound.frameName,
              resolutionLevel: bound.resolutionLevel,
              actionPolarity: bound.actionPolarity,
              humorOpportunity: relationship.incongruity,
              humorFamilies: [gentle.metaphorFamily, playful.metaphorFamily, exaggerated.metaphorFamily],
              boundRoles: {},
              modifiers: [],
              contexts: [explicitLink?.type || relationship.incongruity],
              mechanismIds: [gentle.mechanism, playful.mechanism, exaggerated.mechanism],
              constructionIds: ["gtvh_relationship_composition"],
              sensitivity: bound.sensitivity,
              knowledgeSourcesUsed: [...bound.knowledgeSourcesUsed, "gtvh_hkb"],
            },
            enginePath,
          };
        }
      }
      backgroundOnly = relationship.outcome === "unavailable" && relationship.reason === "Unsupported event relationship";

    }

    if ((!explicitLink || adjunct) && proposition?.targetEntity && proposition.targetEntity !== "item" && proposition.behavioralDynamic !== "general_quirk") {
      // Keep the existing measured-activity realizer's phrase input while
      // exposing separate action and object fields in the semantic handoff.
      const activity = proposition.groundedEvent;
      const realizationInput = proposition.behavioralDynamic === "measured_activity_duration" &&
        activity?.directObject && activity.duration
        ? { ...proposition, primaryAction: [activity.predicate, activity.directObject, proposition.actualLocation].filter(Boolean).join(" ") }
        : proposition;
      const angles = generateSymbolicGtvh(realizationInput);
      if (valid(angles)) {
        return {
          angles: labelAngles(angles),
          bound,
          provenance: {
            frameId: bound.frameId,
            frameName: bound.frameName,
            resolutionLevel: bound.resolutionLevel,
            actionPolarity: bound.actionPolarity,
            humorOpportunity: angles.provenance.dynamic,
            humorFamilies: [angles.provenance.scriptOpposition],
            boundRoles: { target: proposition.targetEntity, actor: proposition.actor },
            modifiers: [proposition.actualLocation, proposition.duration].filter((fact): fact is string => Boolean(fact)),
            contexts: [angles.provenance.dynamic],
            mechanismIds: [angles.provenance.logicalMechanism],
            constructionIds: ["gtvh_symbolic_composition"],
            sensitivity: bound.sensitivity,
            knowledgeSourcesUsed: ["gtvh_rkb", "gtvh_hkb"],
          },
          enginePath,
        };
      }
    }

    const grounded = canonical?.groundedEvent;
    if (!grounded) trace?.("no_grounded_root");
    const related = explicitLink && canonical?.events.find(({ id }) => id === explicitLink.targetEventId);
    const scalar = grounded && (!explicitLink || backgroundOnly)
      ? generateScalarAngles(grounded, bound, related, explicitLink) : undefined;
    const validatedScalar = scalar && valid(scalar.angles) ? scalar : undefined;
    const creative = !validatedScalar && grounded
      ? generateKnowledgeAngles(grounded, bound, explicitLink, related, trace) : undefined;
    const plan = validatedScalar || (creative && valid(creative.angles) ? creative : undefined);
    if (plan) {
      return {
        angles: labelAngles(plan.angles),
        bound,
        provenance: {
          frameId: bound.frameId,
          frameName: bound.frameName,
          resolutionLevel: bound.resolutionLevel,
          actionPolarity: bound.actionPolarity,
          humorOpportunity: plan.scale,
          humorFamilies: plan.families,
          boundRoles: {},
          modifiers: [],
          contexts: [plan.scale],
          mechanismIds: plan.mechanismIds,
          constructionIds: creative?.constructionIds ?? ["gtvh_scalar_composition"],
          sensitivity: bound.sensitivity,
          knowledgeSourcesUsed: [...bound.knowledgeSourcesUsed, "gtvh_hkb"],
        },
        enginePath,
      };
    }

  }

  const unavailable: BoundSituation = { ...bound, outcomeType: "understood_unavailable_humor" };
  return { angles: nonPlayfulAngles(unavailable), bound: unavailable, enginePath };
}

export function generateLocalSemanticAngles(
  text: string,
  seedModifier: number = 0
): ReframeAngles {
  return generateAuthoritativeDetails(text, seedModifier, AUTHORITATIVE_ENGINE_MODE).angles;
}

export function validateStructuredAnglesResponse(data: any): data is {
  gentle: string;
  playful: string;
  exaggerated: string;
} {
  if (!data || typeof data !== "object") return false;
  if (typeof data.gentle !== "string" || data.gentle.trim().length === 0) return false;
  if (typeof data.playful !== "string" || data.playful.trim().length === 0) return false;
  if (typeof data.exaggerated !== "string" || data.exaggerated.trim().length === 0) return false;

  const gWords = data.gentle.trim().split(/\s+/).length;
  const pWords = data.playful.trim().split(/\s+/).length;
  const eWords = data.exaggerated.trim().split(/\s+/).length;

  if (gWords < 4 || gWords > 45) return false;
  if (pWords < 4 || pWords > 45) return false;
  if (eWords < 4 || eWords > 45) return false;

  return true;
}

/** Production generation stays on-device regardless of the caller's mode. */
export async function generateLighterAnglesHybrid(
  _supabase: SupabaseClient | null,
  input: GenerateLighterAnglesInput
): Promise<GenerateLighterAnglesResult> {
  const trimmed = input.text.trim();
  const seed = input.seedModifier || 0;

  const details = generateAuthoritativeDetails(trimmed, seed, input.engineMode || AUTHORITATIVE_ENGINE_MODE);
  const bound = details.bound;
  const outcome = determineReframeOutcome(
    bound || details.legacySituation,
    details.angles,
    bound,
    details.provenance
  );

  const isUnknownTopic = bound ? bound.resolutionLevel >= 4 : (details.legacySituation?.confidence || 0) < 0.35;
  const source: "local_semantic" | "universal_fallback" = isUnknownTopic ? "universal_fallback" : "local_semantic";

  const privacySafeMetadata: ReframeMetadata = {
    semantic_family: bound ? (bound.domainIds[0] || "unknown") : (details.legacySituation?.family || "unknown"),
    semantic_topic: bound ? bound.frameId : (details.legacySituation?.primaryTopic || "unknown"),
    confidence: bound ? (bound.resolutionLevel <= 2 ? 0.9 : bound.resolutionLevel === 3 ? 0.7 : 0.25) : (details.legacySituation?.confidence || 0.25),
    generation_source: source,
    unknown_topic: isUnknownTopic,
    matched_count: bound ? bound.allConcepts.length : (details.legacySituation?.matchedSignals.length || 0),
  };

  return {
    angles: details.angles,
    source,
    enginePath: details.enginePath,
    metadata: privacySafeMetadata,
    outcome,
    provenance: details.provenance,
  };
}
