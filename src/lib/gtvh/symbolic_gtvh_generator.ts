/**
 * Universal Factual GTVH Generator
 *
 * Implements the GTVH Knowledge Resources:
 * - Script Opposition (SO)
 * - Logical Mechanism (LM)
 * - Situation (SI) -> Factual Proposition
 * - Narrative Strategy (NS)
 * - Target (TA)
 * - Language (LA)
 *
 * Uses extracted facts to select and realize distinct humorous perspectives.
 */

import type { FactualProposition } from "./factual_contract_types.ts";
import { formatEntityPhrase, cleanEntityNoun } from "./systemic_semantic_parser.ts";

export interface GtvhScriptOpposition {
  id: string;
  expectedScript: string;
  actualScript: string;
  contrastAxis: string;
}

export interface GtvhLogicalMechanism {
  id: string;
  label: string;
  reasoningRule: string;
}

export interface GtvhAngles {
  gentle: string;
  playful: string;
  exaggerated: string;
  provenance: {
    scriptOpposition: string;
    logicalMechanism: string;
    dynamic: string;
    outcome?: string;
  };
}

// -------------------------------------------------------------
// 1. Script Opposition (SO) Selection
// -------------------------------------------------------------
export function selectScriptOpposition(prop: FactualProposition): GtvhScriptOpposition {
  const dynamic = prop.behavioralDynamic;

  if (dynamic === "conscientious_cleaning_ritual") {
    return {
      id: "so_spontaneous_mess_vs_ceremonial_order",
      expectedScript: "Casual, unhurried domestic flow",
      actualScript: `Inviolable ceremonial maintenance of ${prop.targetEntity}`,
      contrastAxis: "Casual Household Flow vs Inflexible Sanitation Protocol"
    };
  }

  if (dynamic === "post_event_omission") {
    return {
      id: "so_cleanliness_vs_leisure",
      expectedScript: `Prompt completion of ${prop.omittedAction || prop.primaryAction}`,
      actualScript: `Indefinite peaceful leisure ${prop.triggerCondition || "following the event"}`,
      contrastAxis: "Domestic Obligation vs Personal Decompression"
    };
  }

  if (dynamic === "statement_action_contradiction") {
    return {
      id: "so_professed_intent_vs_appetite",
      expectedScript: `Adherence to stated intent (${prop.statedClaim || "verbal assertion"})`,
      actualScript: `Opportunistic acquisition of ${prop.targetEntity}`,
      contrastAxis: "Self-Reported Stance vs Real-Time Relational Acquisition"
    };
  }

  if (dynamic === "environmental_state_transition") {
    return {
      id: "so_natural_silence_vs_sensory_life_support",
      expectedScript: "Sleep sustained by organic quiet",
      actualScript: `Sleep dependent on ${prop.targetEntity}`,
      contrastAxis: "Organic Rest vs Sensory Bio-Feedback Dependency"
    };
  }

  if (dynamic === "sleep_snoring_disturbance") {
    return {
      id: "so_acoustic_monopoly_vs_tactile_fragility",
      expectedScript: "Cooperative bedtime acoustics and peaceful repositioning",
      actualScript: `Acoustic room dominance paired with total outrage at being repositioned`,
      contrastAxis: "Auditory Dominance vs Intolerant Tactile Sensitivity"
    };
  }

  if (dynamic === "asymmetric_effort") {
    return {
      id: "so_comprehensive_chore_vs_selective_amnesty",
      expectedScript: "Treating all domestic cookware with equal effort",
      actualScript: `Selective effort directed away from ${prop.targetEntity}`,
      contrastAxis: "Uniform Labor vs Strategic Obstacle Avoidance"
    };
  }

  if (dynamic === "shopping_analysis_abandonment") {
    return {
      id: "so_evaluation_vs_total_forfeiture",
      expectedScript: "Evaluating options to make a purchase",
      actualScript: `Exhaustive deliberation ending in walking away empty-handed`,
      contrastAxis: "Productive Discernment vs Paralyzed Forfeiture"
    };
  }

  if (dynamic === "indecision_analysis_paralysis") {
    return {
      id: "so_rapid_choice_vs_exhaustive_deliberation",
      expectedScript: "Efficient selection between options",
      actualScript: `Exhaustive deliberation ending in complete abdication to partner`,
      contrastAxis: "Decisive Action vs Infinite Possibility Stagnation"
    };
  }

  if (dynamic === "recurring_viewing_preference") {
    return {
      id: "so_standard_routine_vs_personal_idiosyncrasy",
      expectedScript: "Occasional viewing",
      actualScript: `${prop.primaryAction} ${prop.targetEntity} ${prop.frequency}`,
      contrastAxis: "Occasional viewing versus a recurring personal favorite",
    };
  }

  if (dynamic === "digital_hyperfocus_imbalance") {
    return {
      id: "so_direct_communication_vs_ambient_broadcasting",
      expectedScript: "Prioritizing direct incoming messages",
      actualScript: `Public broadcasting while private messages remain on hold`,
      contrastAxis: "Direct Relational Duty vs Ambient Public Projection"
    };
  }

  return {
    id: "so_standard_routine_vs_personal_idiosyncrasy",
    expectedScript: "Conventional everyday routine",
    actualScript: `Distinct signature habit around ${prop.targetEntity}`,
    contrastAxis: "Standard Expectation vs Signature Domestic Protocol"
  };
}

// -------------------------------------------------------------
// 2. Logical Mechanism (LM) Selection
// -------------------------------------------------------------
export function selectLogicalMechanism(prop: FactualProposition): GtvhLogicalMechanism {
  const dynamic = prop.behavioralDynamic;

  if (dynamic === "conscientious_cleaning_ritual") {
    return {
      id: "lm_consecrated_domestic_ritual",
      label: "Consecrated Domestic Ritual",
      reasoningRule: "The action is not merely routine; it is an essential ceremonial standard of the household."
    };
  }

  if (dynamic === "sleep_snoring_disturbance") {
    return {
      id: "lm_one_way_acoustic_treaty",
      label: "One-Way Acoustic Treaty",
      reasoningRule: "The snoring is classified as ambient weather, but any physical nudge is treated as a diplomatic breach."
    };
  }

  if (dynamic === "statement_action_contradiction") {
    return {
      id: "lm_diplomatic_immunity_foraging",
      label: "Diplomatic Foraging Rights",
      reasoningRule: "A stated declaration of refusal or restraint legally unlocks grazing rights across the table."
    };
  }

  if (dynamic === "measured_activity_duration") {
    return {
      id: "mech_scale_acoustic_distortion",
      label: "Scale distortion",
      reasoningRule: "Use the stated duration while changing the imagined scale of the activity.",
    };
  }

  if (dynamic === "recurring_viewing_preference") {
    return {
      id: "mech_observational_parody",
      label: "Observational parody",
      reasoningRule: "Treat repeated viewing like a programming decision.",
    };
  }

  if (dynamic === "shopping_analysis_abandonment") {
    return {
      id: "lm_curatorial_evaluation_boycott",
      label: "Curatorial Evaluation Without Acquisition",
      reasoningRule: "The comparison itself is the art form; actually purchasing the items would ruin the critique."
    };
  }

  if (dynamic === "asymmetric_effort") {
    return {
      id: "lm_diplomatic_quarantine_treaty",
      label: "Diplomatic Quarantine Treaty",
      reasoningRule: "Challenging items are granted sovereign immunity from domestic dish soap."
    };
  }

  return {
    id: "lm_signature_tradition_charter",
    label: "Sovereign Domestic Protocol",
    reasoningRule: "The observed habit is governed by an unwritten domestic constitution that supersedes outside logic."
  };
}

// -------------------------------------------------------------
// 3. Factual Linguistic Realization (LA)
// -------------------------------------------------------------
export function realizeFactualGtvh(
  prop: FactualProposition,
  so: GtvhScriptOpposition,
  lm: GtvhLogicalMechanism
): GtvhAngles {
  const entity = formatEntityPhrase(prop.targetEntity);
  const bareEntity = cleanEntityNoun(prop.targetEntity);
  const location = prop.actualLocation ? ` ${prop.actualLocation}` : "";
  const duration = prop.duration || "deliberate time";

  // 1. CONSCIENTIOUS DOMESTIC RITUAL (Bed making / Table wiping)
  if (prop.behavioralDynamic === "conscientious_cleaning_ritual") {
    const trigger = prop.triggerCondition ? ` ${prop.triggerCondition}` : "";
    return {
      gentle: `Appreciating that faithfully caring for ${entity}${trigger} is a signature, comforting rhythm in our home.`,
      playful: `Operating a strict five-star luxury standard where perfecting ${entity}${trigger} cannot wait for even a moment.`,
      exaggerated: `Treating ${entity} like a consecrated royal installation where smoothing it out${trigger} is an essential civic duty.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // 2. STATEMENT VS ACTION CONTRADICTION
  if (prop.behavioralDynamic === "statement_action_contradiction") {
    const claim = prop.statedClaim ? `“${prop.statedClaim}”` : "the earlier statement";
    const followThrough = prop.subsequentAction ? `“${prop.subsequentAction}”` : entity;

    return {
      gentle: `The scene opens with ${claim} and takes a little turn at ${followThrough}.`,
      playful: `Apparently ${claim} comes with a loophole for ${followThrough}.`,
      exaggerated: `At the household summit, ${claim} was the opening declaration and ${followThrough} was the surprise amendment.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic, outcome: prop.finalOutcome }
    };
  }

  // 3. SLEEP SNORING DISTURBANCE (Physical Nudge vs Room Snore)
  if (prop.behavioralDynamic === "sleep_snoring_disturbance") {
    const interruption = prop.interruptionAction;
    const sound = `“${prop.primaryAction}”`;
    return {
      gentle: interruption
        ? `The snoring has the main part, and “${interruption}” is a quiet attempt to change the tune.`
        : `The household soundtrack has a surprisingly committed lead whenever someone ${sound}.`,
      playful: interruption
        ? `Apparently the snoring is a live show and “${interruption}” counts as a request from the audience.`
        : `Apparently ${sound} is enough to qualify for a solo on the household soundtrack.`,
      exaggerated: interruption
        ? `Imagine a full snoring orchestra whose only conductor’s cue is “${interruption}”.`
        : `Imagine the full orchestra stepping aside whenever the score says ${sound}.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // 4. ENVIRONMENTAL STATE TRANSITION (Soundtrack / White Noise Wakeup)
  if (prop.behavioralDynamic === "environmental_state_transition") {
    const interruption = prop.interruptionAction || "hitting mute on the remote";
    return {
      gentle: `Finding deep comfort in the steady ambient volume of ${entity}, where quiet silence instantly makes itself felt.`,
      playful: `Requiring ${entity} as a non-negotiable bedtime soundtrack, where ${interruption} triggers an instantaneous awake alert.`,
      exaggerated: `Treating ${entity} as essential biological life support, where ${interruption} sounds a five-alarm wake-up call across the room.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // 5. ASYMMETRIC EFFORT (Exact Cookware / Board Location Preserved!)
  if (prop.behavioralDynamic === "asymmetric_effort") {
    const easyPrefix = prop.easyTaskCompleted
      ? `Meticulously polishing ${formatEntityPhrase(prop.easyTaskCompleted)} while letting `
      : `Granting full diplomatic amnesty while letting `;

    return {
      gentle: `${easyPrefix}${entity} rest undisturbed${location}.`,
      playful: `Drawing a firm domestic quarantine around ${entity}${location}, which clearly requires high-level negotiations to wash.`,
      exaggerated: `Declaring ${entity} a sacred cultural landmark${location} that ordinary dish soap is legally forbidden from touching.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic, outcome: prop.finalOutcome }
    };
  }

  // 6. SHOPPING ANALYSIS ABANDONMENT (Walking Away Empty-Handed!)
  if (prop.behavioralDynamic === "shopping_analysis_abandonment") {
    return {
      gentle: `Treating ${entity} to ${duration} of deep philosophical contemplation before walking away completely free of commitment.`,
      playful: `Conducting an exhaustive ${duration} forensic audit of ${entity} only to walk away without purchasing either.`,
      exaggerated: `Convening a royal investigative commission over ${entity} for ${duration} before heroically deciding that neither option deserves to enter our home.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic, outcome: prop.finalOutcome }
    };
  }

  // 7. INDECISION / MENU ANALYSIS PARALYSIS (Delegating Decision to Partner)
  if (prop.behavioralDynamic === "indecision_analysis_paralysis") {
    return {
      gentle: `Giving ${entity} ${duration} of careful review before graciously passing the final verdict across the table.`,
      playful: `Treating ${entity} like a high-stakes constitutional debate only to conclude that whatever you pick is the objectively correct answer.`,
      exaggerated: `Convening a royal commission over ${entity} for ${duration} before heroically delegating the entire decision across the table.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic, outcome: prop.finalOutcome }
    };
  }

  // 8. POST-EVENT OMISSION
  if (prop.behavioralDynamic === "post_event_omission") {
    const omitted = `“${prop.omittedAction}”`;
    return {
      gentle: `The routine has a soft spot for almost every step. ${omitted} slipped quietly through the cracks.`,
      playful: `Somewhere on the household checklist, ${omitted} is still waiting for its turn in the spotlight.`,
      exaggerated: `The household committee is considering whether to place ${omitted} on the official list of unfinished business.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // 9. DIGITAL HYPERFOCUS IMBALANCE
  if (prop.behavioralDynamic === "digital_hyperfocus_imbalance") {
    const sec = prop.secondaryEntity ? ` while focusing on ${prop.secondaryEntity}` : "";
    return {
      gentle: `Letting ${entity} age like fine vintage notes while sharing immediate visual broadcasts with the wider world.`,
      playful: `Operating a strict communications filter where ${entity} requires ${duration} of review${sec}.`,
      exaggerated: `Treating ${entity} as top-secret diplomatic dispatches that cannot be opened until the public social feed is fully satiated.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic, outcome: prop.finalOutcome }
    };
  }

  if (prop.behavioralDynamic === "measured_activity_duration") {
    const activity = prop.primaryAction.replace(/^being /, "");
    const event = activity.startsWith("in ") ? `${prop.duration} ${activity}` : `${activity} for ${prop.duration}`;
    return {
      gentle: `A little dedication goes a long way, especially when it means ${event}.`,
      playful: `Put ${event} on the calendar as a feature presentation, with its own opening credits.`,
      exaggerated: `Imagine the Olympic committee recognizing ${event} as a new endurance event.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic },
    };
  }

  if (prop.behavioralDynamic === "recurring_viewing_preference") {
    const meter = prop.targetEntity?.match(/^(boring|dull|tedious) (.+)$/i);
    if (meter && prop.frequency && /^(?:all the time|constantly|again and again)$/i.test(prop.frequency)) {
      const description = prop.targetEntity!;
      const context = prop.triggerCondition ? ` ${prop.triggerCondition}` : "";
      const airing = `watching ${description} ${prop.frequency}${context}`;
      return {
        gentle: `${description.charAt(0).toUpperCase() + description.slice(1)} get watched ${prop.frequency}${context}. Apparently excitement can take the day off.`,
        playful: `Imaginary programme meeting: reserve the prime slot for ${airing}. Suspense is off the agenda.`,
        exaggerated: `An endurance commentator would make an event of ${airing}. The thrilling part would be how long it lasts.`,
        provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic },
      };
    }
    const viewing = [prop.primaryAction, prop.targetEntity, prop.frequency, prop.triggerCondition].filter(Boolean).join(" ");
    return {
      gentle: `There's a certain loyalty in ${viewing}. Even the credits must feel appreciated.`,
      playful: `The household programming schedule has one very dependable entry: ${viewing}.`,
      exaggerated: `The International Broadcasting Commission hereby recognizes ${viewing} as a lifetime achievement in staying tuned.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic },
    };
  }

  // 10. HOARDING / UNOPENED EXCESS INVENTORY
  if (prop.behavioralDynamic === "hoarding_or_excess_inventory") {
    const count = prop.quantity || "multiple unopened varieties";
    return {
      gentle: `Quietly curating ${count} of ${bareEntity}${location} just in case the household ever hosts a specialty tasting gala.`,
      playful: `Treating ${entity}${location} like rare domestic collectibles that look much happier resting unopened than being consumed.`,
      exaggerated: `Establishing a private museum archive of ${count} of ${bareEntity}${location}, firmly protected from actual consumption by culinary preservation law.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // 11. PERSISTENT PHYSICAL POSITIONING / CLUTTER
  if (prop.behavioralDynamic === "persistent_physical_positioning") {
    return {
      gentle: `Giving ${entity} a semi-permanent parking spot${location}, as if it naturally belongs to the room's permanent floorplan.`,
      playful: `Treating ${entity}${location} like an interactive modern art exhibit that requires daily domestic display.`,
      exaggerated: `Granting ${entity} full diplomatic squatter's rights${location} until the furniture accepts it as permanent structural architecture.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // 12. CATEGORICAL OPINION DEBATE
  if (prop.behavioralDynamic === "categorical_opinion_debate") {
    const claim = prop.statedClaim ? `“${prop.statedClaim}”` : entity;
    return {
      gentle: `There is something endearing about having a clear position on ${claim}.`,
      playful: `For ${claim}, our household dictionary may need a special editorial meeting.`,
      exaggerated: `The International Committee on Definitions will now hear opening arguments on ${claim}.`,
      provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
    };
  }

  // Universal Fallback
  return {
    gentle: `Appreciating that handling ${entity} follows its own distinct, unhurried cadence in our home.`,
    playful: `Treating ${entity} like a signature household tradition that follows its own private house rules.`,
    exaggerated: `Declaring sovereign household jurisdiction over ${entity}, formally elevating it to a daily ceremonial landmark.`,
    provenance: { scriptOpposition: so.id, logicalMechanism: lm.id, dynamic: prop.behavioralDynamic }
  };
}

export function generateSymbolicGtvh(prop: FactualProposition): GtvhAngles {
  const so = selectScriptOpposition(prop);
  const lm = selectLogicalMechanism(prop);
  return realizeFactualGtvh(prop, so, lm);
}
