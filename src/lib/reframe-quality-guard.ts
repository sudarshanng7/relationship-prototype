/**
 * Quality Guard for Purple Garden Reframe Generation.
 *
 * Validates candidate angles before presentation:
 * - Semantic relevance and context preservation
 * - Prevention of unsupported hallucinations (unrelated objects, rooms)
 * - Length and brevity constraints
 * - Tone distinctness across cards
 * - Strict sensitivity safeguards (no victim-blaming, humiliation, or coercion dismissal)
 * - Repetition prevention
 */

import type { InterpretedSituation } from "./situation-interpreter.ts";
import type { BoundSituation } from "./knowledge-resolver.ts";
import type { ComposedAngles } from "./tone-composer.ts";

export interface QualityValidationResult {
  isValid: boolean;
  issues: string[];
  validatedAngles: ComposedAngles;
}

const FORBIDDEN_DISMISSIVE_WORDS = [
  "silly",
  "hysterical",
  "laugh it off",
  "get over it",
  "just relax",
  "calm down",
  "overreacting",
  "not a big deal",
];

// Ungrounded generic phrases that indicate generation failure / hallucinated templates
const FORBIDDEN_UNGROUNDED_GENERIC_PATTERNS = [
  /pause button/i,
  /afternoon recess/i,
  /unprecedented pause/i,
  /domestic observers announce/i,
  /declared sovereignty over that corner/i,
  /test our daily observation skills/i,
  /resting quietly right where it is/i,
  /small human moment/i,
  /small everyday moment that just asks for a calm breath/i,
  /routine routine/i,
  /rhythm around the routine/i,
  /honoring the cozy everyday rhythm around the (?:hands|routine|things|stuff)/i,
  /granting routine an unhurried/i,
  /\bthe item\b/i,
];

function wordCount(str: string): number {
  return str.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Validates generated angles against strict quality criteria.
 */
export function validateReframeQuality(
  angles: ComposedAngles,
  situation: InterpretedSituation | BoundSituation
): QualityValidationResult {
  const issues: string[] = [];

  const { gentle, playful, exaggerated } = angles;

  // 1. Non-empty string check
  if (!gentle || !playful || !exaggerated) {
    issues.push("Empty angle text detected");
  }

  // 2. Tone distinctness
  if (gentle === playful || playful === exaggerated || gentle === exaggerated) {
    issues.push("Angles must be materially distinct strings");
  }

  // 3. Length constraints
  const gCount = wordCount(gentle);
  const pCount = wordCount(playful);
  const eCount = wordCount(exaggerated);

  if (gCount < 5 || gCount > 30) {
    issues.push(`Gentle tone word count (${gCount}) out of range (5-30)`);
  }
  if (pCount < 6 || pCount > 35) {
    issues.push(`Playful tone word count (${pCount}) out of range (6-35)`);
  }
  if (eCount < 7 || eCount > 40) {
    issues.push(`Exaggerated tone word count (${eCount}) out of range (7-40)`);
  }

  // 4. Sensitivity safeguards for boundary concerns
  const sens = situation?.sensitivity;
  if (sens === "boundary" || sens === "serious" || sens === "boundary_concern" || sens === "serious_unsafe") {
    const combined = (gentle + " " + playful + " " + exaggerated).toLowerCase();
    for (const forbidden of FORBIDDEN_DISMISSIVE_WORDS) {
      if (combined.includes(forbidden)) {
        issues.push(`Forbidden dismissive term "${forbidden}" found in boundary reframe`);
      }
    }
  }

  // 5. Ungrounded generic template rejection:
  // Reject ungrounded cliches and mechanical raw noun substitutions across all outputs
  const combinedAll = gentle + " " + playful + " " + exaggerated;
  for (const pat of FORBIDDEN_UNGROUNDED_GENERIC_PATTERNS) {
    if (pat.test(combinedAll)) {
      issues.push(`Ungrounded generic template "${pat}" rejected`);
      break;
    }
  }

  // 6. Semantic grounding and anti-contradiction checks
  const boundSit = "rawText" in situation ? (situation as BoundSituation) : null;
  if (boundSit && boundSit.rawText) {
    const rawLower = boundSit.rawText.toLowerCase();
    const combinedLower = combinedAll.toLowerCase();

    // Guard: Active cleaning must not emit soaking/untouched/ignored lines
    if (boundSit.actionPolarity === "active" && /\b(scrub|scrubbing|clean|cleaning|wash|washing)\b/i.test(rawLower)) {
      if (/\b(soaking|bubble bath|unwashed|ignored|waiting for brave|untouched)\b/i.test(combinedLower)) {
        issues.push("Contradictory soaking/omission reframe emitted for active cleaning action");
      }
    }

    // Guard: Avoided/negated chores must not emit vigorous scrubbing lines
    if ((boundSit.actionPolarity === "avoided" || boundSit.actionPolarity === "negated") &&
        /\b(scrubbing so enthusiastically|elbow grease|shaving mirror|upper-body arm workout)\b/i.test(combinedLower)) {
      issues.push("Contradictory vigorous scrubbing reframe emitted for avoided/negated chore");
    }

    // Guard: Unrelated room/location hallucination guard
    if (/\bkitchen\b/i.test(rawLower) && !/\bbedroom\b/i.test(rawLower) && /\bcheck how the bedroom is doing\b/i.test(combinedLower)) {
      issues.push("Contradictory room hallucination (bedroom in kitchen chore)");
    }

    // 6b. Positive Semantic Grounding Validation:
    // Every reframe candidate MUST be anchored to the customer's input semantics.
    // It must preserve at least one core lexical or canonical concept (the primary entity, action verb,
    // trigger, consequence, or context) rather than purely disjoint filler.
    const entities = Object.values(boundSit.boundRoles || {}).map((r) => r.canonicalName?.toLowerCase()).filter(Boolean);
    const rawTokens = rawLower.split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !/^(about|after|before|every|their|there|these|those|which|would|could|should)$/.test(t));
    const salientKeyTerms = Array.from(new Set([...entities, ...rawTokens]));

    // Check gentle, playful, exaggerated individually for positive semantic grounding
    for (const [toneName, angleText] of Object.entries({ gentle, playful, exaggerated })) {
      const aLower = angleText.toLowerCase();
      const hasDirectGrounding = salientKeyTerms.some((term) => aLower.includes(term));
      // In absence of direct substring matching, check if generalized behavioral concepts are reflected
      const hasBehavioralGrounding = /\b(routine|schedule|arrival|leaving|sofa|furniture|wash|clean|soak|sleep|television|phone|screen|towel|clothes|dish|kitchen|door|carton|fridge|coffee|grinder|review|order|bed|vacuum|shower|drawer|grocer|aisle)\b/i.test(aLower);

      if (!hasDirectGrounding && !hasBehavioralGrounding) {
        issues.push(`Angle "${toneName}" lacks positive semantic grounding to input entities or behavioral proposition`);
      }
    }
  }

  // 7. Basic grammar checks (starts with capital, ends with valid terminal punctuation)
  const isCapitalized = (s: string) => /^[A-Z"“]/.test(s.trim());
  const hasTerminalPunctuation = (s: string) => /[.!?"]$/.test(s.trim());

  if (!isCapitalized(gentle) || !isCapitalized(playful) || !isCapitalized(exaggerated)) {
    issues.push("Angles must start with an uppercase letter or quote");
  }
  if (!hasTerminalPunctuation(gentle) || !hasTerminalPunctuation(playful) || !hasTerminalPunctuation(exaggerated)) {
    issues.push("Angles must end with terminal punctuation");
  }

  return {
    isValid: issues.length === 0,
    issues,
    validatedAngles: angles,
  };
}
