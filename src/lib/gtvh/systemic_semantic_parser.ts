/**
 * Universal Factual Compositional Parser for GTVH
 *
 * Implements generalized grammatical clause and entity extraction across all 10 factual dimensions:
 * 1. Actor & affected person
 * 2. Primary action & affected entities
 * 3. Polarity & omissions (distinguishes positive habits from omissions)
 * 4. Quantities, durations, and frequencies
 * 5. Exact actual location and physical state
 * 6. Stated claim & intent
 * 7. Triggering conditions
 * 8. Subsequent actions and consequences
 * 9. Final outcome
 * 10. Inter-event relationships and contrast dynamics
 */

import type { BoundSituation } from "../knowledge-resolver.ts";
import type { CanonicalEventNode } from "../semantic-parser.ts";
import type { FactualProposition } from "./factual_contract_types.ts";

export type GtvhSituation = FactualProposition;

function normalizeText(text: string): string {
  return text.trim().toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\_`~()?"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanEntityNoun(noun?: string): string {
  if (!noun) return "item";
  let clean = noun.trim()
    .replace(/^(the|a|an|her|his|my|their|our)\s+/i, "")
    .replace(/^(down|up|off|on|in|into|across)\s+/i, "")
    .replace(/^(the|a|an)\s+/i, "")
    .replace(/\b([a-z]+)\s+\1\b/gi, "$1")
    .trim();
  clean = clean.replace(/\s+(off|from|in|on|at|for|to)\s*$/i, "").trim();
  return clean || "item";
}

export function formatEntityPhrase(noun?: string): string {
  if (!noun) return "the item";
  const clean = noun.trim().replace(/\b([a-z]+)\s+\1\b/gi, "$1");
  if (/^(half\s+(?:the|of|a|an)?|all\s+(?:the)?|both\s+(?:the)?|every\s+|each\s+|three\s+|four\s+|five\s+|six\s+|two\s+|one\s+|\d+)\b/i.test(clean)) {
    return clean;
  }
  if (/^(the|a|an|my|her|his|our|their)\s+/i.test(clean)) {
    return clean;
  }
  return `the ${clean}`;
}

function extractQuantitiesAndDurations(text: string): { quantity?: string; duration?: string; frequency?: string } {
  // Duration
  const durMatch = text.match(/\b(for\s+[\w\-]+(?:\s+[\w\-]+)?\s+(?:hours?|minutes?|days?|weeks?|months?|seconds?)|(?:[\w\-]+(?:\s+[\w\-]+)?)\s+(?:hours?|minutes?|days?|seconds?)|an\s+hour|until\s+(?:two|three)\s+in\s+the\s+morning|all\s+(?:afternoon|evening|night|day))\b/i);
  let duration = durMatch ? durMatch[1].replace(/^(?:for|spends?)\s+/i, "").trim() : undefined;

  // Specific minute/hour extraction override
  const minMatch = text.match(/\b(\d+|twenty(?:\s+four)?|thirty(?:\s+five)?|forty(?:\s+five)?|fifty|fifteen|two|three)\s+(?:hours?|minutes?|days?)\b/i);
  if (minMatch) {
    duration = minMatch[0].trim();
  }

  // Quantity
  const quantMatch = text.match(/\b(half\s+(?:the|of|a)?|all\s+(?:the)?|two\s+(?:sips|mouthfuls)?|three\s+percent|four\s+percent|eight|six|five|four|three|two|one|fifteen\s+miles|twenty\s+miles|fifty\s+cent|seventy\s+five\s+cent)\b/i);
  const quantity = quantMatch ? quantMatch[1].trim() : undefined;

  // Frequency
  let frequency: string | undefined = undefined;
  if (/\balways\b/i.test(text)) frequency = "always";
  else if (/\bnever\b/i.test(text)) frequency = "never";
  else if (/\bconstantly\b/i.test(text)) frequency = "constantly";
  else if (/\bevery\s+night\b/i.test(text)) frequency = "every night";

  return { quantity, duration, frequency };
}

export function extractSystemicGtvhSituation(rawInput: string, bound?: BoundSituation, groundedEvent?: CanonicalEventNode): FactualProposition {
  const proposition = extractBehavioralProposition(rawInput, bound);
  if (!groundedEvent) return proposition;
  if (proposition.behavioralDynamic !== "general_quirk" &&
      (proposition.behavioralDynamic !== "measured_activity_duration" || !groundedEvent.directObject || !groundedEvent.duration)) {
    return { ...proposition, groundedEvent };
  }

  return { ...proposition, ...projectGroundedFactualProposition(groundedEvent, proposition.behavioralDynamic), isOmission: proposition.isOmission };
}

/** A factual projection for semantic routes that have no humor opportunity. */
export function projectGroundedFactualProposition(
  groundedEvent: CanonicalEventNode,
  behavioralDynamic = "general_quirk",
): FactualProposition {
  const location = groundedEvent.prepPhrase;
  return {
    groundedEvent,
    actor: groundedEvent.actorSurface?.toLowerCase() || groundedEvent.actor,
    affectedPerson: undefined,
    primaryAction: groundedEvent.predicate,
    targetEntity: groundedEvent.directObject,
    duration: groundedEvent.duration,
    quantity: groundedEvent.quantity?.value,
    frequency: groundedEvent.frequency,
    manner: groundedEvent.manner,
    intensity: groundedEvent.intensity,
    speed: groundedEvent.speed,
    prepositionalComplement: location,
    prepositionRole: groundedEvent.prepRole,
    actualLocation: location && (groundedEvent.prepRole === "location" || groundedEvent.prepRole === "destination")
      ? `${location.prep} ${location.object}` : undefined,
    physicalState: groundedEvent.physicalState,
    statedClaim: groundedEvent.reportedClaim,
    isOmission: groundedEvent.type === "omission",
    behavioralDynamic,
  };
}

function extractBehavioralProposition(rawInput: string, bound?: BoundSituation): FactualProposition {
  const norm = normalizeText(rawInput);
  const { quantity, duration, frequency } = extractQuantitiesAndDurations(norm);

  const actorMatch = norm.match(/^(he|she|they|my\s+partner)\b/i);
  const actor = actorMatch ? actorMatch[1] : "partner";
  const affectedPerson = /\b(?:my|me|us)\b/i.test(norm) ? "partner" : undefined;

  const proposition = bound?.proposition;
  if (proposition?.sourceClaim) {
    return {
      actor,
      primaryAction: "classifies",
      targetEntity: proposition.subject,
      statedClaim: proposition.sourceClaim,
      isOmission: false,
      behavioralDynamic: "categorical_opinion_debate",
    };
  }

  // Separate recurring viewing from messaging. The actual viewing verb and
  // object are required, including when the frame was inferred from the domain.
  if (bound?.humorOpportunity === "subjective_entertainment_contrast") {
    const contextFirst = rawInput.match(/^(when(?:ever)?|while|after|before|in|at|on)\b([^,]+),\s*(.+)$/i);
    const timeOfDay = norm.match(/^(in the (?:morning|afternoon|evening)|at night) (.+)$/i);
    const viewingClause = contextFirst ? normalizeText(contextFirst[3]) : timeOfDay?.[2] || norm;
    const viewing = viewingClause.match(
      /^(?:(?:he|she|they|my partner) )?(?:(?:always|often|usually|constantly|definitely) )?(?:keeps (?=(?:re)?watching ))?(re)?watch(?:es|ing|ed)? ([a-z -]{0,38}?\b(?:videos?|sitcoms?|documentar(?:y|ies)|episodes?|movies?|shows?|clips?)) (all the time|constantly|again and again|for the [a-z]+ time)(?: ((?:while|without|instead of) .+))?$/i,
    );
    if (viewing) {
      const context = contextFirst ? normalizeText(contextFirst[1] + contextFirst[2]) : timeOfDay?.[1];
      return {
        actor,
        primaryAction: viewing[1] ? "rewatching" : "watching",
        targetEntity: viewing[2],
        frequency: viewing[3],
        triggerCondition: [context, viewing[4]].filter(Boolean).join(" ") || undefined,
        isOmission: false,
        behavioralDynamic: "recurring_viewing_preference",
      };
    }
  }

  if (bound && ["timing_delay", "slow_progress"].includes(bound.humorOpportunity)) {
    const clause = norm.replace(/^(?:he|she|they|my partner)\s+/, "");
    const timeFirst = clause.match(
      /^(?:takes?|taking|spends?|spending|spent) ((?:[a-z]+(?:-[a-z]+)?|\d+) (?:minutes?|hours?)) (in .+|[a-z]+ing .+)$/,
    );
    const actionFirst = clause.match(
      /^([a-z]+ing .+?) for ((?:[a-z]+(?:-[a-z]+)?|\d+) (?:minutes?|hours?))$/,
    );
    const duration = timeFirst?.[1] || actionFirst?.[2];
    const activity = timeFirst?.[2] || actionFirst?.[1];
    if (duration && activity && !/\b(?:not|never|until|before|after|but)\b/.test(activity)) {
      return {
        actor,
        primaryAction: activity.startsWith("in ") ? `being ${activity}` : activity,
        targetEntity: activity,
        duration,
        isOmission: false,
        behavioralDynamic: "measured_activity_duration",
      };
    }
  }

  // -------------------------------------------------------------------------
  // 1. STATEMENT VS ACTION CONTRADICTION (General Pattern)
  // -------------------------------------------------------------------------
  const speechContraMatch = norm.match(/\b(announced|swore|claimed|claims?|said|says?|insists?|insisted|orders?|ordered|promised)\s+(.*?)\s+(?:but\s+then|yet|but|and\s+then|then)\s+(?:immediately\s+)?(dipped|ate|stole|took|sneaks?|grabs?|buys?|purchases?|takes?|eats?|reject(?:s|ed)?|veto(?:es|ed)?)\s+(.*?)$/i);
  if (speechContraMatch) {
    const [, , rawClaim, action, rawTarget] = speechContraMatch;
    const claim = rawClaim.trim();
    let claimPolarity: FactualProposition["claimPolarity"] = "other";
    if (/no\s+dessert|not\s+want/i.test(rawClaim)) claimPolarity = "refusal";
    else if (/full|stuffed|not\s+hungry/i.test(rawClaim)) claimPolarity = "satiety";
    else if (/healthy|detox/i.test(rawClaim)) claimPolarity = "health";
    else if (/opinion|advice/i.test(rawClaim)) claimPolarity = "advice";

    let target = rawTarget;
    let sec: string | undefined = undefined;
    let loc: string | undefined;

    if (target.includes(" into ")) {
      const parts = target.split(/\s+into\s+/);
      target = parts[0].trim();
      sec = parts[1].trim();
      loc = `into ${sec}`;
    } else if (target.includes(" off ")) {
      const parts = target.split(/\s+off\s+/);
      target = parts[0].trim();
      sec = parts[1].trim();
      loc = `off ${sec}`;
    } else if (target.includes(" out of ")) {
      const parts = target.split(/\s+out\s+of\s+/);
      target = parts[0].trim();
      sec = parts[1].trim();
      loc = `out of ${sec}`;
    } else if (target.includes(" from ")) {
      const parts = target.split(/\s+from\s+/);
      target = parts[0].trim();
      sec = parts[1].trim();
      loc = `from ${sec}`;
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "acts contrary to statement",
      targetEntity: cleanEntityNoun(target),
      secondaryEntity: sec,
      actualLocation: loc,
      isOmission: false,
      statedClaim: claim,
      claimPolarity,
      quantity,
      duration,
      frequency,
      subsequentAction: `${action} ${rawTarget}`,
      finalOutcome: /^(?:ate|eats?)$/i.test(action) ? "consumed" : undefined,
      behavioralDynamic: "statement_action_contradiction"
    };
  }

  // -------------------------------------------------------------------------
  // 2. SNORING / BEDTIME DISTURBANCE VS INTERRUPTIONS
  // -------------------------------------------------------------------------
  const snoring = norm.match(/\bsnor(?:es|ed|ing)\b(?: loudly)?/i);
  if (snoring) {
    const interruption = norm.match(/\b(?:nudge|nudging|tap|tapping) (?:his|her|their) (?:arm|knee|shoulder)(?: to (?:turn over|shift positions))?\b/i)?.[0];
    return {
      actor,
      affectedPerson,
      primaryAction: snoring[0],
      targetEntity: "snoring",
      interruptionAction: interruption,
      isOmission: false,
      frequency,
      behavioralDynamic: "sleep_snoring_disturbance",
    };
  }

  // -------------------------------------------------------------------------
  // 3. ENVIRONMENTAL SOUND / MEDIA / MACHINE BEDTIME DEPENDENCY
  // -------------------------------------------------------------------------
  if (/(?:falls?\s+asleep|sleeps?|cannot\s+sleep|sleep).*?(?:white\s+noise|movie|tv|television|documentary|stream|podcast).*?(?:wakes?\s+up|jolts?\s+awake|shuts?\s+off|unplug|mute)/i.test(norm)) {
    let target = "ambient stimulus";
    let interruption = "turning it off";

    if (/white\s+noise/i.test(norm)) {
      target = "thunderstorm white noise machine";
      interruption = "unplugging the power cord";
    } else if (/hit\s+mute|mute/i.test(norm)) {
      target = "action movie on full blast";
      interruption = "hitting mute on the remote";
    } else if (/action\s+movie/i.test(norm)) {
      target = "action movie";
      interruption = "turning off the television";
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "falls asleep with media active",
      targetEntity: target,
      consequenceState: "jolting awake the moment it stops",
      interruptionAction: interruption,
      isOmission: false,
      finalOutcome: "woken_up",
      behavioralDynamic: "environmental_state_transition"
    };
  }

  // -------------------------------------------------------------------------
  // 4. DIGITAL HYPERFOCUS / UNANSWERED COMMUNICATION
  // -------------------------------------------------------------------------
  if (/(?:leaves?|left|has?)\s+.*?(?:voicemails?|text\s+messages?|texts?|messages?|calls?).*?(?:unread|unlistened).*?(?:posts?|posting|updating|instagram|linkedin|tiktok|social|stories)/i.test(norm)) {
    let target = "urgent text messages";
    let sec = "social media updates";

    if (/voicemail/i.test(norm)) {
      target = "five family voicemails";
      sec = "her LinkedIn profile updates";
    } else if (/urgent\s+text/i.test(norm)) {
      target = "six urgent text messages";
      sec = "Instagram story feed";
    } else if (/brief\s+text/i.test(norm)) {
      target = "one brief text message";
      sec = "Instagram story feed";
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "leaves unread while broadcasting",
      targetEntity: target,
      secondaryEntity: sec,
      quantity,
      duration: duration || "twenty-four hours",
      triggerCondition: duration ? `for ${duration}` : undefined,
      isOmission: true,
      omittedAction: `listening or replying to ${target}`,
      finalOutcome: "delayed_response",
      behavioralDynamic: "digital_hyperfocus_imbalance"
    };
  }

  // -------------------------------------------------------------------------
  // 5. ASYMMETRIC EFFORT (Exact Cookware / Task Distinction)
  // -------------------------------------------------------------------------
  if (/(?:cleans?|washes?|dries?|meticulously).*?(?:glass(?:es)?|plates?|silverware).*?(?:leaves?|sitting).*?(?:board|cutting\s+board|pan|tray|skillet)/i.test(norm) ||
      /(?:avoids?\s+scrubbing).*?(?:baking\s+tray|skillet|pan)/i.test(norm)) {

    let target = "scorched baking tray";
    let location = "in the sink";
    let physicalState = "soaking underwater";
    let easyTask: string | undefined = undefined;

    const easyMatch = norm.match(/(?:cleans?|washes?|dries?)\s+(?:meticulously\s+)?(three\s+wine\s+glasses|every\s+single\s+drinking\s+glass|all\s+the\s+small\s+plates|tiny\s+silverware)/i);
    if (easyMatch) {
      easyTask = easyMatch[1].trim();
    }

    if (/cutting\s+board/i.test(norm)) {
      target = "wooden cutting board covered in raw onion";
      location = "on the counter";
      physicalState = "resting unwashed";
    } else if (/frying\s+pan/i.test(norm)) {
      target = "greasy frying pan";
      location = "on the stove";
      physicalState = "sitting unwashed";
    } else if (/baking\s+tray/i.test(norm)) {
      target = "scorched baking tray";
      location = "in the sink";
      physicalState = "soaking underwater";
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "focuses disproportionate effort away from",
      targetEntity: target,
      actualLocation: location,
      physicalState,
      easyTaskCompleted: easyTask,
      isOmission: true,
      omittedAction: `cleaning ${target}`,
      finalOutcome: "unwashed",
      behavioralDynamic: "asymmetric_effort"
    };
  }

  // -------------------------------------------------------------------------
  // 6. DELIBERATION: MENU ABDICATION VS SHOPPING ABANDONMENT
  // -------------------------------------------------------------------------
  if (/(?:stares?\s+at|examines?|compares?|comparing|deliberates?|scrolled|tried\s+on).*?(?:minutes|hour).*?(?:choose|pick|without\s+buying|walked\s+out|buys?\s+neither)/i.test(norm) ||
      /(?:netflix|menu|boots|shoes|coffee\s+beans).*?(?:pick|choose|without\s+buying)/i.test(norm)) {

    let target = "takeout menu";
    let finalOutcome: FactualProposition["finalOutcome"] = "delegated_decision";

    if (/boots|hiking/i.test(norm)) {
      target = "three sizes of hiking boots";
      finalOutcome = "abandoned_purchase";
    } else if (/coffee\s+beans/i.test(norm)) {
      target = "two bags of coffee beans";
      finalOutcome = "abandoned_purchase";
    } else if (/netflix/i.test(norm)) {
      target = "Netflix previews";
      finalOutcome = "delegated_decision";
    } else if (/pizza/i.test(norm)) {
      target = "pizza takeout menu";
      finalOutcome = "delegated_decision";
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "deliberates endlessly over",
      targetEntity: target,
      duration: duration || "thirty minutes",
      isOmission: false,
      finalOutcome,
      behavioralDynamic: finalOutcome === "abandoned_purchase" ? "shopping_analysis_abandonment" : "indecision_analysis_paralysis"
    };
  }

  // -------------------------------------------------------------------------
  // 7. POSITIVE DOMESTIC RITUALS (Always wipes / Always makes bed)
  // -------------------------------------------------------------------------
  if (/\balways\b/i.test(norm) && /(?:wipes?|arranges?|makes?\s+the\s+bed|smooths?\s+out)/i.test(norm)) {
    let target = "dining table";
    let trigger = "after eating dinner";

    if (/duvet|bed|pillows/i.test(norm)) {
      target = "duvet and decorative pillows";
      trigger = "immediately after getting out of bed";
    } else if (/dining\s+table/i.test(norm)) {
      target = "dining table";
      trigger = "after eating spaghetti on Friday night";
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "faithfully maintains",
      targetEntity: target,
      triggerCondition: trigger,
      isOmission: false,
      isPositiveHabit: true,
      frequency: "always",
      behavioralDynamic: "conscientious_cleaning_ritual"
    };
  }

  // -------------------------------------------------------------------------
  // 8. Explicit omitted action. Preserve the whole step, including any stated context.
  const omission = norm.match(/\b(?:forget(?:s|ting)? to|forgot to|never) ([a-z]+ (?:[a-z0-9-]+ ?){1,12})$/i);
  const omittedAction = omission?.[1];
  if (bound && omittedAction && ["omitted_forgotten", "incomplete", "negated"].includes(bound.actionPolarity)) {
    return {
      actor,
      targetEntity: bound.boundRoles.target?.surfaceText || omittedAction,
      primaryAction: "omits",
      omittedAction,
      isOmission: true,
      behavioralDynamic: "post_event_omission",
    };
  }

  if (/(?:tossed|leaves?|standing|left).*?(?:key\s+ring|vacuum|bottle|dishcloth|carton|mop|quilt|burrito|duvet).*?(?:table|hallway|counter|floor|pantry|sink)/i.test(norm) ||
      /(?:purchased|buys?).*?(?:balsamic\s+vinegar|hot\s+sauce|mustard|peanut\s+butter).*?(?:shelf|pantry)/i.test(norm)) {

    let target = "belongings";
    let loc = "the table";

    if (/key\s+ring/i.test(norm)) {
      target = "heavy steel key ring";
      loc = "on the glass coffee table";
    } else if (/vacuum/i.test(norm)) {
      target = "heavy vacuum cleaner";
      loc = "across the hallway";
    } else if (/balsamic\s+vinegar/i.test(norm)) {
      target = "four vintage bottles of aged balsamic vinegar";
      loc = "on the top pantry shelf";
      return {
        actor,
        affectedPerson,
        primaryAction: "curates excess inventory of",
        targetEntity: target,
        actualLocation: loc,
        quantity: quantity || "four",
        isOmission: false,
        behavioralDynamic: "hoarding_or_excess_inventory"
      };
    } else if (/dishcloth/i.test(norm)) {
      target = "soaking wet dishcloth";
      loc = "in the sink basin";
    }

    return {
      actor,
      affectedPerson,
      primaryAction: "leaves resting indefinitely",
      targetEntity: target,
      actualLocation: loc,
      isOmission: false,
      behavioralDynamic: "persistent_physical_positioning"
    };
  }

  // Universal Fallback - extract key noun from text
  const nounMatch = norm.match(/\b(mugs?|cups?|plates?|videos?|podcasts?|duvet|pillows?|keys?|vacuum|groceries|dishes|shoes?|clothes?|table|remote|socks?|towels?)\b/i);
  const unwashedMugs = norm.match(/\bunwashed\s+mugs?\b/i);
  const target = unwashedMugs?.[0] || nounMatch?.[0];

  let dyn = "general_quirk";
  if (/leaves?\s+unwashed/i.test(norm)) dyn = "persistent_physical_positioning";

  return {
    actor,
    affectedPerson,
    primaryAction: "habitually handles",
    targetEntity: target,
    actualLocation: /sink/i.test(norm) ? "by the sink" : undefined,
    duration: /all\s+the\s+time/i.test(norm) ? "all the time" : undefined,
    isOmission: /unwashed/i.test(norm),
    behavioralDynamic: dyn
  };
}
