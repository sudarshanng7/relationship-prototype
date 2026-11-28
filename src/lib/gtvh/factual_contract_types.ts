import type { CanonicalEventNode, CanonicalInterEventRelation, CanonicalSemanticContext } from "../semantic-parser.ts";

/**
 * Complete Factual Composition Contract for GTVH Engine
 *
 * Captures all 10 factual dimensions:
 * 1. Actor and affected person
 * 2. Action and affected entity
 * 3. Polarity and omission
 * 4. Quantity, duration, and frequency
 * 5. Actual location and physical state
 * 6. Stated claim or intention
 * 7. Triggering action and condition
 * 8. Subsequent action and consequence
 * 9. Final outcome
 * 10. Relationships between events
 */

export interface FactualProposition {
  // Original evidence remains separate from legacy behavior-specific wording.
  groundedEvent?: CanonicalEventNode;
  events?: CanonicalEventNode[];
  relations?: CanonicalInterEventRelation[];
  context?: CanonicalSemanticContext;
  relatedEvent?: CanonicalEventNode;
  eventRelationship?: CanonicalInterEventRelation;
  // 1. Actors
  actor: string; // e.g. "he", "she", "partner"
  affectedPerson?: string; // e.g. "me", "dinner partner"

  // 2. Action & Affected Entity
  primaryAction: string; // e.g. "leaves", "cleans", "examines", "wipes", "snores"
  targetEntity?: string; // e.g. "greasy frying pan", "pizza takeout menu", "chocolate mousse"
  secondaryEntity?: string; // e.g. "takeout box", "my plate", "Instagram stories"

  // 3. Polarity & Omission
  isOmission: boolean; // true if an expected action was omitted/refused/not done
  omittedAction?: string; // e.g. "wiping down the dining table", "washing the frying pan"
  isPositiveHabit?: boolean; // true if doing an active positive routine ("always wipes")

  // 4. Quantities, Durations, Frequencies
  quantity?: string; // e.g. "six", "half", "all", "two"
  duration?: string; // e.g. "eight hours", "forty-five minutes", "thirty-five minutes"
  manner?: string;
  intensity?: string;
  speed?: string;
  frequency?: string; // e.g. "always", "never", "every Friday night"

  // 5. Location & Physical State
  prepositionalComplement?: CanonicalEventNode["prepPhrase"];
  prepositionRole?: CanonicalEventNode["prepRole"];
  actualLocation?: string; // e.g. "on the stove", "in the sink", "on my plate"
  physicalState?: string; // e.g. "soaking underwater", "greasy", "on full blast"

  // 6. Stated Claim or Intention
  statedClaim?: string; // e.g. "insisting he is completely stuffed", "claiming she does not want dessert"
  claimPolarity?: "satiety" | "refusal" | "health" | "advice" | "other";

  // 7. Triggering Action / Condition
  triggerCondition?: string; // e.g. "after eating spaghetti on Friday night", "while watching television"

  // 8. Subsequent Action / Consequence
  subsequentAction?: string; // e.g. "eats chocolate mousse off my plate", "wakes up immediately"
  consequenceState?: string; // e.g. "complaining loudly if disturbed"
  interruptionAction?: string; // e.g. "hitting mute on the remote", "tapping his arm to turn over"

  // 9. Final Outcome
  finalOutcome?: "delegated_decision" | "abandoned_purchase" | "delayed_response" | "woken_up" | "consumed" | "unwashed";

  // 10. Inter-Event Relationship & Contrast Type
  behavioralDynamic: string;
  easyTaskCompleted?: string; // e.g. "every single drinking glass"
}
