import { RUNTIME_KNOWLEDGE_BUNDLE } from "../compiled-knowledge-data.ts";
import { bindSituation } from "../knowledge-resolver.ts";
import { validateReframeQuality } from "../reframe-quality-guard.ts";
import { getIndexedPredicateCandidates, identifyBehavioralRelationship, type BehavioralRelationship, type CanonicalInterEventRelation, type CanonicalSemanticParse } from "../semantic-parser.ts";
import type { FactualProposition } from "./factual_contract_types.ts";

type VerifiedSituation = Pick<CanonicalSemanticParse, "raw" | "events" | "relations" | "inferredDynamic" | "context">;
type Tone = "gentle" | "playful" | "exaggerated";
type Incongruity = "contradiction" | "disproportion" | "incomplete";
type Angle = {
  text: string;
  mechanism: string;
  metaphorFamily: string;
};

const { mechanisms, metaphors, constructions } = RUNTIME_KNOWLEDGE_BUNDLE.entities;
const constructionMetadata = Object.values(constructions);
const tones = ["gentle", "playful", "exaggerated"] as const;

// Each metaphor assigns a different role to both sides of the same event link.
// The source facts are action phrases from the verified nodes, including their modifiers.
const perspectives: Record<Incongruity, Record<Tone, {
  mechanism: keyof typeof mechanisms;
  metaphorFamily: keyof typeof metaphors;
  realize: (first: string, second: string, skipped: boolean) => string;
}>> = {
  contradiction: {
    gentle: {
      mechanism: "mech_harmless_personification",
      metaphorFamily: "meta_fictional_administration",
      realize: (rule, exception) =>
        `The left hand got the memo about ${rule}. The right hand got straight to ${exception}.`,
    },
    playful: {
      mechanism: "mech_observational_parody",
      metaphorFamily: "meta_fictional_administration",
      realize: (rule, exception) =>
        `In the household rulebook, ${rule} is the policy and ${exception} is the small print that overrides it.`,
    },
    exaggerated: {
      mechanism: "mech_comic_escalation",
      metaphorFamily: "meta_diplomatic_treaty",
      realize: (rule, exception) =>
        `Imagine a summit where ${rule} is the treaty and ${exception} is the emergency exemption written into it.`,
    },
  },
  disproportion: {
    gentle: {
      mechanism: "mech_harmless_personification",
      metaphorFamily: "meta_broadway_musical",
      realize: (larger, smaller) =>
        `Main act: ${smaller}. Somehow ${larger} steals the stage.`,
    },
    playful: {
      mechanism: "mech_timing_anticlimax",
      metaphorFamily: "meta_public_broadcasting",
      realize: (larger, smaller) =>
        `On tonight's imaginary schedule, ${larger} gets the prime slot and ${smaller} gets squeezed in before the credits.`,
    },
    exaggerated: {
      mechanism: "mech_comic_escalation",
      metaphorFamily: "meta_space_mission",
      realize: (larger, smaller) =>
        `Mission Control would give ${larger} the countdown and ${smaller} the footnote.`,
    },
  },
  incomplete: {
    gentle: {
      mechanism: "mech_harmless_personification",
      metaphorFamily: "meta_broadway_musical",
      realize: (next, pending, skipped) =>
        `Somehow ${next} gets a curtain call while ${pending} ${skipped ? "never makes it out of" : "is still waiting in"} the wings.`,
    },
    playful: {
      mechanism: "mech_timing_anticlimax",
      metaphorFamily: "meta_public_broadcasting",
      realize: (next, pending, skipped) =>
        `The programme has already cut to ${next}. As for ${pending}? ${skipped ? "That episode never airs" : "That’s the cliffhanger"}.`,
    },
    exaggerated: {
      mechanism: "mech_comic_escalation",
      metaphorFamily: "meta_space_mission",
      realize: (next, pending, skipped) =>
        `Imagine Mission Control giving ${next} the green light while ${pending} ${skipped ? "never gets checked off" : "is still unchecked"} on the preflight checklist.`,
    },
  },
};

// The closing clause is the semantic bridge, not a generic tag line. Each
// bridge assigns a comic consequence to the specific link being realized.
const bridges: Record<BehavioralRelationship, Record<Tone, string>> = {
  contradiction: {
    gentle: "The announcement and the follow-through seem to have received different memos.",
    playful: "The small print has quietly overturned the headline.",
    exaggerated: "The exception just filed to become the entire policy.",
  },
  double_standard: {
    gentle: "The rule seems to change when the roles are reversed.",
    playful: "Same move, different player, entirely different referee.",
    exaggerated: "The rulebook now has separate editions for each side.",
  },
  refusal: {
    gentle: "That part of the job got a very quiet veto.",
    playful: "One task made the shortlist. The other never got an interview.",
    exaggerated: "An imaginary committee has granted the rejected option permanent exemption.",
  },
  omission: {
    gentle: "The last step seems to have missed its cue.",
    playful: "The setup made it into the episode. The follow-through is still on the cutting-room floor.",
    exaggerated: "Mission Control has everything ready except the instruction to actually proceed.",
  },
  disproportion: {
    gentle: "The supporting act seems to have stolen the show.",
    playful: "Apparently the trailer booked more time than the feature.",
    exaggerated: "Mission Control gave the countdown top billing and the launch a footnote.",
  },
  incomplete: {
    gentle: "The next act started before the first got its curtain call.",
    playful: "The sequel is already on screen while the original is still on a cliffhanger.",
    exaggerated: "Mission Control launched the second mission before signing off on the first.",
  },
  consequence: {
    gentle: "The cause and the result arrived together, like a package deal.",
    playful: "The receipt includes the original decision and the side effect.",
    exaggerated: "The inquiry traced the whole incident back to its opening move.",
  },
  interference: {
    gentle: "One activity wandered into the other’s time slot.",
    playful: "One act managed to become the other act’s surprise soundtrack.",
    exaggerated: "The stage manager now has two shows fighting over one stage.",
  },
  dependency: {
    gentle: "One part of the routine apparently won’t start without its cue.",
    playful: "The second bit has been hired to operate the first bit’s on switch.",
    exaggerated: "Mission Control refuses to proceed until the designated condition is confirmed.",
  },
  search_overlap: {
    gentle: "At least the search brought its own evidence.",
    playful: "The missing property was helping with the search.",
    exaggerated: "Picture a detective interviewing the prime witness, only to learn the witness is the missing property.",
  },
  capacity_conflict: {
    gentle: "The extra arrival might have to shuffle sideways.",
    playful: "The imaginary reservations desk is still taking bookings at full capacity.",
    exaggerated: "Imagine the new arrival getting a welcome banner and an engineering report on where it might fit.",
  },
  prerequisite: {
    gentle: "There seems to be a little opening ceremony.",
    playful: "The main event is waiting for its warm-up act to finish.",
    exaggerated: "Imagine an official cutting a ribbon the moment the preliminary events are over.",
  },
  substitution: {
    gentle: "One option took a little detour past the other.",
    playful: "The understudy appears to have taken the lead role.",
    exaggerated: "Imagine an awards ceremony for the surprise replacement.",
  },
  repetition: {
    gentle: "The repeat button is getting quite the workout.",
    playful: "The encore has quietly taken over the programme.",
    exaggerated: "Every available slot has been reserved for another repeat.",
  },
  preference: {
    gentle: "The favourite has a very firm hold on the top spot.",
    playful: "The running order is open to suggestions, with one remarkably permanent headliner.",
    exaggerated: "The selection committee has renewed its favourite for another imaginary lifetime term.",
  },
};

const effortPayoffs: Record<Tone, string> = {
  gentle: "That's quite a crew for such a small job.",
  playful: "Imagine the whole production team turning up for a cameo.",
  exaggerated: "Imagine an expedition crew setting up base camp for the smallest job on the itinerary.",
};

function realizeLinkedClause(kind: BehavioralRelationship, tone: Tone, first: string, marker: string, second: string) {
  const payoff = kind === "disproportion" && /^(?:(?:just|only) )?to$/i.test(marker)
    ? effortPayoffs[tone] : bridges[kind][tone];
  if (kind === "search_overlap") {
    const search = first.match(/^(searching|looking|hunting)(.*?) for ([\w'’-]+(?: [\w'’-]+){0,4})$/i);
    if (search && tone !== "gentle") {
      const [, , location, sought] = search;
      return tone === "playful"
        ? `The search for ${sought} had a built-in clue: ${second}. Even the evidence came along.`
        : `Case file: the search for ${sought}. The imaginary detective’s notes: searching${location} while ${second}.`;
    }
  }
  if (kind === "capacity_conflict") {
    const acquired = first.match(/^(?:buys?|buying|bought) (another [\w'’-]+(?: [\w'’-]+){0,5})$/i)?.[1];
    if (acquired) {
      if (tone === "gentle") return `Buying ${acquired} when ${second}? It might need to shuffle sideways.`;
      if (tone === "playful") return `No vacancy when ${second}, yet ${acquired} gets bought. The imaginary reservations desk is still open.`;
      return `Imagine the space planner’s brief: fit ${acquired} after it’s bought, when ${second}.`;
    }
  }
  if (kind === "omission" && tone === "playful") {
    const forgotten = second.match(/^(?:forgot|forgets|forgetting) to (.+)$/i)?.[1];
    if (forgotten) {
      return `Opening act: ${first}. The forgotten encore was to ${forgotten}.`;
    }
  }
  const opening = first.charAt(0).toUpperCase() + first.slice(1);
  return `${opening} ${marker} ${second}. ${payoff}`;
}

export function preservesRelationship(
  angle: string,
  kind: BehavioralRelationship,
  tone: Tone,
  first: string,
  marker: string,
  second: string,
): boolean {
  // Require the original directed link and the actual relationship-specific
  // payoff, not merely the occurrence of both event nouns.
  return angle === realizeLinkedClause(kind, tone, first, marker, second);
}

type GraphComposition = {
  kind: BehavioralRelationship;
  lines: readonly [string, string, string];
  families: readonly [keyof typeof metaphors, keyof typeof metaphors, keyof typeof metaphors];
  anchors?: readonly string[];
};

function composeGroundedGraph(situation: VerifiedSituation): GraphComposition | undefined {
  const [source, target] = situation.events;
  if (!source || source.negation || source.execution === "negated" || source.clauseSpan.split(/\s+/).length > 19) return;
  const contrast = situation.context?.behavioralContrast;
  const opposition = contrast?.opposition;
  if (contrast && opposition) {
    const { axis, expected, observed } = opposition;
    if (axis === "pace" || axis === "conduct") {
      const request = situation.events.find((event) => event.id === opposition.expectedEventId);
      const subject = target?.actorSurface;
      if (request?.actor !== "self" || !subject || !/^(?:he|she|they)$/i.test(subject)) return;
      return { kind: contrast.kind, families: ["meta_fictional_administration", "meta_sports_broadcasting", "meta_high_court"],
        lines: [
          `The request to me: “${expected}.” Meanwhile, ${subject} is ${observed}. Apparently the rule has two settings.`,
          `Two lanes, two rulebooks: I’m asked to ${expected}, while ${subject} is ${observed}.`,
          `Imaginary ruling: I’m asked to ${expected}. ${subject.charAt(0).toUpperCase() + subject.slice(1)} is ${observed}. The referee would need a rulebook for each lane.`,
        ] };
    }
    if (axis === "preference") {
      return { kind: contrast.kind, families: ["meta_michelin_inspector", "meta_banking_treasury", "meta_high_court"],
        lines: [
          `The verdict on ${expected}: not a fan. The choice: ${observed}.`,
          `Imaginary receipt: ${expected} got a thumbs-down, while the selection was ${observed}.`,
          `Imagine an appeals court hearing the objection to ${expected}, then seeing ${observed} listed as the choice.`,
        ] };
    }
    if (axis === "evaluation") {
      return { kind: contrast.kind, families: ["meta_public_broadcasting", "meta_cinema_noir", "meta_broadway_musical"],
        lines: [
          `Looked ${observed}. Said “${expected}.” Two different reviews of the same moment.`,
          `Imagine a detective with two clues: a ${observed} look, and the statement “${expected}.” The case stays open.`,
          `A fictional press night: the spoken review is “${expected}.” The ${observed} look gets a separate billing.`,
        ] };
    }
    if (axis === "degree") {
      return { kind: contrast.kind, families: ["meta_culinary_minimalism", "meta_fictional_administration", "meta_weather_meteorology"],
        lines: [
          `“${expected},” followed by ${observed}. The dial appears to have gone the other way.`,
          `Imaginary recipe amendment: after “${expected},” add ${observed}.`,
          `A fictional heat advisory: “${expected}.” The follow-up? Adding ${observed}.`,
        ] };
    }
    if (axis === "timing") {
      return { kind: contrast.kind, families: ["meta_broadway_musical", "meta_airline_flight", "meta_space_mission"],
        lines: [
          `Arriving ${expected} came with an opening act: ${observed}. That part got the bad review.`,
          `Travel advisory: arrival ${expected}. The wait, according to the complaint, gets one star.`,
          `Imagine Mission Control celebrating arrival ${expected}, then filing a complaint about the countdown it still has to sit through.`,
        ] };
    }
  }

  if (contrast?.kind === "contradiction" && source.reportedClaim && target?.directObject &&
      !target.negation && /^(?:eat\w*|ate|tak\w*|took|finish\w*|reject\w*|veto\w*)$/i.test(target.predicate)) {
    const claim = source.reportedClaim;
    const action = target.clauseSpan.replace(/^(?:he|she|they|my partner) /i, "");
    const choice = /^(?:reject|veto)/i.test(target.predicate);
    return { kind: contrast.kind, families: ["meta_fictional_administration", "meta_high_court", "meta_broadway_musical"],
      lines: [
        `The announcement, “${claim}.” The amendment: ${action}.`,
        `Imaginary ${choice ? "shortlist" : "menu"} policy: “${claim}.” The exception in the small print: ${action}.`,
        `Imagine a two-act play. Act one: “${claim}.” Act two: ${action}. The second act rewrites the first.`,
      ] };
  }

  const declined = situation.events.find((event) => event.execution === "refused");
  if (/^refus\w*$/i.test(source.predicate) && declined?.directObject) {
    const action = declined.clauseSpan;
    return { kind: "refusal", families: ["meta_fictional_administration", "meta_high_court", "meta_diplomatic_treaty"],
      lines: [
        `“${action}” got a veto. One less item on this particular agenda.`,
        `Household agenda: ${action}. Motion declined before it even reached the floor.`,
        `Imagine a whole summit called to discuss one motion, “${action},” only to adjourn at the veto.`,
      ] };
  }

  const object = source.directObject;
  const duration = source.duration;
  const place = source.prepPhrase;
  const sought = /^(?:look|look\w*|search\w*|hunt\w*)$/i.test(source.predicate) &&
    place?.prep === "for" ? place.object : undefined;
  if (duration && sought && !object) {
    return { kind: "disproportion", families: ["meta_cinema_noir", "meta_expedition_travel", "meta_public_broadcasting"],
      lines: [
        `${duration} looking for ${sought}? That’s a little mystery with staying power.`,
        `Imagine a search party briefing: objective, ${sought}. Time already spent, ${duration}.`,
        `The imaginary documentary on looking for ${sought} has ${duration} of search footage before it gets to the ending.`,
      ] };
  }
  if (duration && object && / on$/i.test(object) && /^(?:keep\w*|leav\w*)$/i.test(source.predicate) &&
      /\blights? on$/i.test(object)) {
    const lights = object.slice(0, -3);
    return { kind: "disproportion", families: ["meta_rock_concert", "meta_public_broadcasting", "meta_broadway_musical"],
      lines: [
        `${lights} on ${duration}? A very committed lighting crew.`,
        `Tonight’s programming: ${lights} on ${duration}. Apparently the station skipped the sign-off.`,
        `Imagine a theatre billing ${lights} as the star, with the beam on for the whole run: ${duration}.`,
      ] };
  }
  if (duration && object && / soaking$/i.test(object) && place && /^(?:days|weeks|hours)$/i.test(duration)) {
    const item = object.slice(0, -8);
    const location = `${place.prep} ${place.object}`;
    return { kind: "omission", families: ["meta_historical_monument", "meta_art_gallery", "meta_archaeological_dig"],
      lines: [
        `${item} soaking ${location} for ${duration}? The soaking phase has settled in.`,
        `Imaginary gallery label: ${item}, soaking ${location}. Running time: ${duration}.`,
        `Picture an archaeologist surveying ${item} soaking ${location} for ${duration}, trying to date the start of the soak.`,
      ] };
  }
  const number = source.quantity?.count;
  if (number && number > 2 && object && place?.prep === "for" &&
      /^(?:pack\w*|tak\w*)$/i.test(source.predicate) && /\b(?:outfits?|changes of clothes|shirts?|trousers|pants|dresses|pairs of shoes)\b/i.test(object) &&
      /\b(?:overnight|one.day|single.day|one night|single night)\b/i.test(place.object)) {
    const inventory = `${source.quantity?.value} ${object}`;
    const trip = place.object;
    return { kind: "disproportion", families: ["meta_expedition_travel", "meta_fashion_runway", "meta_airline_flight"],
      lines: [
        `Packing ${inventory} for ${trip}? A modest trip with a very well-prepared wardrobe.`,
        `Imaginary fashion itinerary: ${trip}. The collection being packed for it: ${inventory}.`,
        `Picture the travel briefing for ${trip}: the packing list gives ${inventory} their own section.`,
      ] };
  }
  if (object && source.frequency && /^for the .+ time/i.test(source.frequency) &&
      /^(?:tell\w*|told|retell\w*|repeat\w*|shar\w*)$/i.test(source.predicate) &&
      /^(?:the|that) same /i.test(object)) {
    const fullFrequency = source.clauseSpan.match(/\bfor the .+? time(?: (?:this|last|each) (?:day|week|month|year))?$/i)?.[0];
    if (!fullFrequency) return;
    const ordinal = fullFrequency.replace(/^for the /i, "");
    return { kind: "repetition", families: ["meta_public_broadcasting", "meta_rock_concert", "meta_library_archives"],
      lines: [
        `${object}, told for the ${ordinal}. The rerun has a loyal timeslot.`,
        `Imaginary encore announcement: ${object}, told for the ${ordinal}. No change to the running order.`,
        `Picture a library indexing ${object}: told for the ${ordinal}. It might need a catalogue entry of its own.`,
      ] };
  }
  const [link] = situation.relations;
  // These planners consume concrete roles the corpus audit found stranded
  // in the canonical graph. They do not use the resolver's category as fact.
  const claim = source.reportedClaim?.replace(/^that /i, "");
  const label = claim?.match(/^(.{2,45}?) (does not count as|doesn't count as|cannot count as|should count as|is not|isn't) (.{2,35})$/i);
  if (label && (!link || link.type === "embedded") && !/\b(?:and|but|because|unless|while|if|then)\b/i.test(label[3]) &&
      /\b(?:exercise|sport|workout|training|reading|cooking)\b/i.test(label[3])) {
    const [, subject, relation, category] = label;
    const assertion = `${subject} ${relation} ${category}`;
    return { kind: "preference", anchors: [subject, relation, category],
      families: ["meta_library_archives", "meta_fictional_administration", "meta_high_court"],
      lines: [
        `Opinion filed: “${assertion}”. The category label is getting its own workout.`,
        `One entry in the household dictionary is under review: “${assertion}”. The activity can carry on while the label is debated.`,
        `In an imaginary court of definitions, “${assertion}” has made it onto the docket. The category itself is the witness.`,
      ] };
  }
  if (!link && source.quantity?.count && source.quantity.count >= 3 &&
      /^(?:set\w*|schedul\w*|program\w*)$/i.test(source.predicate)) {
    const series = source.clauseSpan.match(/\b((?:phone |morning |backup )?alarms) ((?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+) minutes? apart)(?: (every [\w -]+))?$/i);
    if (series) {
      const [, signal, spacing, schedule] = series;
      const inventory = `${source.quantity.value} ${signal}`;
      const interval = schedule ? `${spacing} ${schedule}` : spacing;
      return { kind: "repetition", anchors: [inventory, interval],
        families: ["meta_broadway_musical", "meta_rock_concert", "meta_space_mission"],
        lines: [
          `${inventory}, ${interval}. Waking up gets an overture with several cues.`,
          `Encore schedule for ${inventory}: ${interval}. The morning has more than one opening number.`,
          `Imagine Mission Control assigning separate countdowns to ${inventory}, ${interval}, for one wake-up.`,
        ] };
    }
  }
  if (!link && object && source.physicalState === "empty" && place?.prep === "to" &&
      /^return\w*$/i.test(source.predicate) && /\b(?:fridge|refrigerator|freezer|cupboard|shelf)\b/i.test(place.object)) {
    const destination = place.object;
    return { kind: "substitution", anchors: [object, destination],
      families: ["meta_postal_service", "meta_art_gallery", "meta_banking_treasury"],
      lines: [
        `${object} back in ${destination}. Even the empties have a return address.`,
        `Display note for ${destination}: ${object}, returned with absolutely nothing to show inside.`,
        `A fictional inventory audit of ${destination}: ${object} returned. Contents counted without opening a new ledger.`,
      ] };
  }
  if (link?.marker === "after" && target && !target.negation && object &&
      /^(?:leav\w*|left|keep\w*)$/i.test(source.predicate) && /\b(?:light|lamp|bulb)s? on$/i.test(object) &&
      /^(?:go\w*|went|leav\w*|left|walk\w*|head\w*)$/i.test(target.predicate)) {
    const activity = target.clauseSpan.replace(/^(?:he|she|they|my partner) /i, "");
    return { kind: "incomplete", anchors: [object, activity],
      families: ["meta_broadway_musical", "meta_public_broadcasting", "meta_space_mission"],
      lines: [
        `${object} after ${activity}. The lighting department stayed for the encore.`,
        `End-of-programme note: even after ${activity}, ${object}. The broadcast had a rather bright sign-off.`,
        `Imagine the departure checklist: ${activity}, done. Status on the panel: ${object}.`,
      ] };
  }
  if (link?.marker === "instead of" && object && place && target &&
      /^(?:leav\w*|drop\w*|plac\w*|put\w*)$/i.test(source.predicate) &&
      /^(?:(?:the|a) )?(?:wardrobe|closet|drawer|shelf|rack|hook|cupboard)$/i.test(target.clauseSpan)) {
    const actual = `${place.prep} ${place.object}`;
    const alternative = /^(?:the|a) /i.test(target.clauseSpan) ? target.clauseSpan : `the ${target.clauseSpan}`;
    return { kind: "substitution", anchors: [object, actual, alternative],
      families: ["meta_fictional_administration", "meta_fashion_runway", "meta_postal_service"],
      lines: [
        `${object} landed ${actual} instead of ${alternative}. Storage took a little detour.`,
        `Wardrobe report: ${object}, left ${actual} instead of ${alternative}. Apparently there’s a second collection.`,
        `Imaginary tracking update for ${object}: ${actual} instead of ${alternative}. Delivery complete, address flexible.`,
      ] };
  }
  if (link?.type === "temporal_simultaneous" && target && !target.negation && object && source.frequency &&
      /^(?:watch\w*|rewatch\w*)$/i.test(source.predicate) && /^(?:boring|dull|tedious) /i.test(object)) {
    const concurrent = target.clauseSpan;
    return { kind: "repetition", anchors: [object, source.frequency, concurrent],
      families: ["meta_broadway_musical", "meta_public_broadcasting", "meta_olympic_gymnastics"],
      lines: [
        `${object} ${source.frequency} while ${concurrent}. The routine has a low-suspense soundtrack.`,
        `Programming note: ${object} are the companion feature ${source.frequency} while ${concurrent}.`,
        `An endurance commentator would cover watching ${object} ${source.frequency} while ${concurrent}. The excitement is in keeping it going.`,
      ] };
  }
  // Treat the result and its location as two roles, even when the input
  // describes the state without giving a person as the subject.
  const location = place && `${place.prep} ${place.object}`;
  if (object && location && /^unwashed\b/i.test(object) && /^(?:leav\w*|left|put\w*)$/i.test(source.predicate)) {
    return { kind: "omission", anchors: [object, location],
      families: ["meta_broadway_musical", "meta_postal_service", "meta_airline_flight"],
      lines: [
        `${object} ${location}. Front-row seats for a wash that’s still to come.`,
        `Status of ${object}: delivered ${location}, wash pending. The delivery part went beautifully.`,
        `Imagine a departure board for ${object} ${location}. Destination: washed. Status: still at the gate.`,
      ] };
  }
  const missed = situation.events.find((event) => event.execution === "omitted");
  if (/^(?:forget\w*|forgot)$/i.test(source.predicate) && missed?.directObject &&
      missed.prepPhrase?.prep === "on" && /\b(?:collection|pickup|bin) day$/i.test(missed.prepPhrase.object)) {
    const when = missed.prepPhrase.object;
    const action = missed.clauseSpan.replace(/ on .+$/i, "");
    return { kind: "omission", anchors: [action, when],
      families: ["meta_broadway_musical", "meta_postal_service", "meta_space_mission"],
      lines: [
        `${when} arrived on cue. The forgotten part was to ${action}.`,
        `Pickup rehearsal: remember to ${action} on ${when}. The cue that got missed was the one at home.`,
        `Mission log for ${when}: forgot to ${action}. The launch procedure never got its first step.`,
      ] };
  }
  if (/^(?:mak\w* up|made up)$/i.test(source.predicate)) {
    const naming = source.clauseSpan.match(/^(?:mak\w* up|made up) ((?:[a-z-]+ )?(?:names|nicknames)) for ([\w -]+) and for ([\w -]+)$/i);
    if (naming && !source.actorSurface) {
      const [, labels, first, second] = naming;
      return { kind: "substitution", anchors: [labels, first, second],
        families: ["meta_broadway_musical", "meta_secret_agent", "meta_fictional_administration"],
        lines: [
          `Making up ${labels} for ${first} and for ${second}. Everyone gets a stage name.`,
          `Imaginary cast list: ${first} and ${second}, both appearing under ${labels} made up for them.`,
          `Imagine an office that registers ${labels} made up for ${first} and for ${second}. The aliases would need their own filing cabinet.`,
        ] };
    }
  }
  if (link?.marker === "when" && target && /^(?:increas\w*|ris(?:es?|ing))$/i.test(source.predicate) &&
      /\b(?:decibels?|volume)\b/i.test(source.actorSurface || "") &&
      /^(?:tell\w*|retel\w*)$/i.test(target.predicate) && target.directObject) {
    const activity = target.clauseSpan;
    return { kind: "interference", anchors: [activity],
      families: ["meta_public_broadcasting", "meta_rock_concert", "meta_weather_meteorology"],
      lines: [
        `The conversation gets louder when someone is ${activity}. A story with its own volume slider.`,
        `Soundcheck notes: conversation first, then a volume rise when someone is ${activity}. No extra speaker needed.`,
        `Imaginary indoor forecast: rising volume when someone is ${activity}, with a chance of a very emphatic ending.`,
      ] };
  }
  if (source.type === "state" && object && source.physicalState &&
      /^(?:half|partly) (?:open(?:ed)?|closed|shut)$/i.test(source.physicalState)) {
    const state = source.physicalState.replace(/opened$/i, "open");
    const persistent = source.frequency ? `${source.frequency} ` : "";
    const copula = source.clauseSpan.match(/\b(is|are|was|were)\b/i)?.[0] || "are";
    return { kind: "incomplete", anchors: [object, state],
      families: ["meta_fictional_administration", "meta_maritime_voyage", "meta_space_mission"],
      lines: [
        `${object}, ${persistent}${state}. They’ve mastered the halfway point.`,
        `Status report: ${object} ${copula} ${persistent}${state}. Open and shut each get half a vote.`,
        `Mission log: ${object}, ${persistent}${state}. The halfway checkpoint appears to be the destination.`,
      ] };
  }
  if (source.type === "state" && object && location && /^(?:left|placed|put|dropped)$/i.test(source.predicate)) {
    return { kind: "substitution", anchors: [object, location],
      families: ["meta_fictional_administration", "meta_postal_service", "meta_expedition_travel"],
      lines: [
        `${object} ${location}. The parking spot appears to be wherever they stopped.`,
        `Delivery note for ${object}: left ${location}. Apparently that’s an address now.`,
        `Imagine a map with one very specific landmark: ${object}, left ${location}. The legend would need a symbol just for that.`,
      ] };
  }
  const refusal = situation.events.find((event) => event.execution === "refused");
  if (object && location && source.quantity?.count && /^open tabs$/i.test(object) &&
      refusal && /^clos\w*$/i.test(refusal.predicate) && /^them$/i.test(refusal.directObject || "")) {
    const inventory = `${source.quantity.value} ${object}`;
    return { kind: "refusal", anchors: [inventory, location],
      families: ["meta_library_archives", "meta_airline_flight", "meta_high_court"],
      lines: [
        `${inventory} ${location}, with a standing veto on closing them. Quite a collection.`,
        `Departure board for ${inventory} ${location}: no departures approved. Closing them was vetoed.`,
        `Imagine a court hearing for ${inventory} ${location}. One motion on the docket: close them. Refused.`,
      ] };
  }
  const omission = situation.events.find((event) => event.execution === "omitted");
  if (source.type === "state" && object && source.physicalState && link?.marker === "because" &&
      target?.actorSurface === "we" && omission && /^(?:water|feed|wash)\b/i.test(omission.predicate) &&
      omission.directObject === "them") {
    const state = source.physicalState;
    const action = omission.predicate;
    return { kind: "consequence", anchors: [object, state, action],
      families: ["meta_fictional_administration", "meta_broadway_musical", "meta_weather_meteorology"],
      lines: [
        `${object}, ${state} because we forgot to ${action} them. They’ve submitted a fairly clear report.`,
        `Review of the ${object}: ${state}. We forgot to ${action} them, so the performance review practically wrote itself.`,
        `Local advisory: ${object}, ${state}. We forgot to ${action} them, and the forecast came in loud and clear.`,
      ] };
  }
  if (link?.type === "coordination" && target?.duration && target.directObject &&
      /^(?:go|goes|went)$/i.test(source.predicate) && /^(?:explor\w*|brows\w*|wander\w*)$/i.test(target.predicate)) {
    const purpose = source.clauseSpan.match(/\bfor ([\w -]+)$/i)?.[1];
    if (purpose && !source.actorSurface && !target.negation) {
      const time = target.duration;
      const area = target.directObject;
      const activity = `${target.predicate} ${area}`;
      return { kind: "disproportion", anchors: [purpose, time, area],
        families: ["meta_broadway_musical", "meta_airline_flight", "meta_expedition_travel"],
        lines: [
          `Went for ${purpose}. Spent ${time} ${activity}. The side plot got the running time.`,
          `Itinerary update: trip for ${purpose}, with ${time} ${activity}. Quite a layover.`,
          `Expedition log: out for ${purpose}, spent ${time} ${activity}. Somewhere the original itinerary is feeling very small.`,
        ] };
    }
  }
  if (link?.type === "coordination" && target && !target.negation && /^(?:argu\w*|debat\w*)$/i.test(source.predicate) &&
      place?.prep === "with" && /^(?:tak\w*|took)$/i.test(target.predicate) && /\baccidental\b/i.test(target.directObject || "") &&
      /\bdetour$/i.test(target.directObject || "") && !source.actorSurface) {
    const counterpart = place.object;
    const detour = target.directObject!;
    return { kind: "substitution", anchors: [counterpart, detour],
      families: ["meta_high_court", "meta_airline_flight", "meta_sports_broadcasting"],
      lines: [
        `Arguing with ${counterpart} and taking ${detour}. The discussion came with a very scenic agenda.`,
        `Itinerary: debate with ${counterpart}, plus ${detour}. The route had a speaking part too.`,
        `An imaginary commentator would list both events: argument with ${counterpart}, then a replay of ${detour}.`,
      ] };
  }
  const positioned = /^(?:leav\w*|left|drop\w*|plac\w*)$/i.test(source.predicate);
  const legacyShape = object?.match(/^(.+) (tangled|crumpled|bunched)$/i);
  const shape = /^(?:tangled|crumpled|bunched)$/i.test(source.physicalState || "")
    ? source.physicalState : legacyShape?.[2];
  const shapedObject = legacyShape?.[1] ?? object;
  if (positioned && shapedObject && shape && location && link?.marker === "after" && target && !target.negation &&
      /^(?:watch\w*|read\w*|play\w*)$/i.test(target.predicate) && target.directObject) {
    const result = `${shapedObject} ${shape}`;
    const setup = target.clauseSpan;
    return { kind: "substitution", families: ["meta_broadway_musical", "meta_art_gallery", "meta_sports_broadcasting"],
      lines: [
        `After ${setup}, the closing act: ${result} ${location}.`,
        `Gallery label: ${shapedObject}, ${shape} ${location}. This installation followed ${setup}.`,
        `An imaginary commentator would replay ${setup}, then cut to the final formation: ${result} ${location}.`,
      ] };
  }
  if (positioned && source.physicalState === "empty" && source.quantity?.count && object && location &&
      /\b(?:cups?|mugs?|bottles?|glasses?|containers?)$/i.test(object) &&
      /\b(?:desk|table|counter|shelf|shelves|worktop)\b/i.test(place.object)) {
    const inventory = `${source.quantity.value} ${object}`;
    return { kind: "disproportion", anchors: [inventory, location], families: ["meta_art_gallery", "meta_postal_service", "meta_banking_treasury"],
      lines: [
        `${inventory} ${location}. Nothing left in the mugs, but a full turnout.`,
        `Return address for ${inventory}: ${location}. Apparently this is where the empties report for duty.`,
        `The inventory ${location}: ${inventory}. All that bookkeeping, and the contents column is still blank.`,
      ] };
  }
  // Performance motifs share the foreground action and its mundane subject.
  // They differ in what gets cast, booked or reviewed.
  const narrated = /^sing\w*$/i.test(source.predicate) && object?.match(/^narration about (.+)$/i);
  const delivery = /^us\w*$/i.test(source.predicate) && object?.match(/^(?:a|an) (.+ voice)$/i);
  const audience = delivery && link?.marker === "when" && target?.directObject &&
    /^(?:greet\w*|call\w*|address\w*)$/i.test(target.predicate) ? target.directObject : undefined;
  if (narrated && location) {
    const task = narrated[1];
    return { kind: "substitution", families: ["meta_rock_concert", "meta_public_broadcasting", "meta_broadway_musical"],
      lines: [
        `${task} has live narration ${location}. And the narrator sings.`,
        `The broadcast ${location} has one feature: ${task}, narrated entirely in song.`,
        `On the imaginary playbill ${location}, ${task} gets a sung narration instead of a programme note.`,
      ] };
  }
  if (audience && delivery && target?.prepPhrase) {
    const voice = delivery[1];
    const greetingPlace = `${target.prepPhrase.prep} ${target.prepPhrase.object}`;
    return { kind: "substitution", families: ["meta_rock_concert", "meta_broadway_musical", "meta_public_broadcasting"],
      lines: [
        `${audience} gets greeted ${greetingPlace} in a ${voice}. Quite an entrance cue.`,
        `Casting note: for greeting ${audience} ${greetingPlace}, the speaking part goes to a ${voice}.`,
        `If the greeting to ${audience} ${greetingPlace} aired live, that ${voice} would need its own frequency.`,
      ] };
  }
  if (/^cr(?:y|ies|ied|ying)$/i.test(source.predicate)) {
    const stimulus = place?.prep === "over" && /\b(?:movies?|films?|cartoons?) scene$/i.test(place.object)
      ? place.object.replace(/\bmovies scene$/i, "movie scene") : undefined;
    const reportedCause = link?.marker === "because" && target && /\b(?:film|movie|cartoon|show)\b/i.test(target.clauseSpan)
      ? target.clauseSpan : undefined;
    if (stimulus || reportedCause) {
      const reason = stimulus || `the part where ${reportedCause}`;
      return { kind: "consequence", families: ["meta_broadway_musical", "meta_michelin_inspector", "meta_public_broadcasting"],
        lines: [
          `Crying over ${reason}. That scene did its job with feeling to spare.`,
          `Review of ${reason}: it served up tears. Any tissues would be the side dish.`,
          `An imaginary screening warning for ${reason}: may cause crying before the credits have a chance to roll.`,
        ] };
    }
  }
  if (link?.type === "coordination" && target && !target.negation && /^roll\w*$/i.test(source.predicate) &&
      /^like (?:a|an) [\w -]+$/i.test(object || "") && /^tak\w*$/i.test(target.predicate) &&
      /^all the (?:duvet|blankets?|covers?|comforter)$/i.test(target.directObject || "") && target.prepPhrase) {
    const cover = target.directObject!;
    const when = `${target.prepPhrase.prep} ${target.prepPhrase.object}`;
    return { kind: "disproportion", families: ["meta_culinary_minimalism", "meta_fashion_runway", "meta_airline_flight"],
      lines: [
        `Rolling ${object} and taking ${cover} ${when}. The wrapping is generous.`,
        `Nightwear report: rolled ${object}, taking ${cover} ${when}. An unusually well-draped look.`,
        `Imaginary baggage notice: rolling ${object} ${when}, with ${cover} claimed as carry-on.`,
      ] };
  }
  if (!link && /^scroll\w*$/i.test(source.predicate) && place?.prep === "on") {
    const setting = place.object.match(/^((?:the|a|my|his|her|their) phone) (in bed) (in the dark)$/i);
    if (setting) {
      const [, screen, position, light] = setting;
      return { kind: "interference", families: ["meta_rock_concert", "meta_public_broadcasting", "meta_cinema_noir"],
        lines: [
          `Scrolling on ${screen} ${position} ${light}. The phone gets the solo. The lights are already down.`,
          `Studio setup for scrolling on ${screen}: ${position}, ${light}. No studio lighting necessary.`,
          `Picture the closing shot: ${light}, ${position}, still scrolling on ${screen}. The phone gets the close-up.`,
        ] };
    }
  }
  if (link?.marker === "before" && /^wander\w*$/i.test(source.predicate) &&
      (place?.prep === "like" || (place?.prep === "around" && /^like /i.test(place.object))) && target?.directObject && /^first\b/i.test(target.directObject)) {
    const motif = place.prep === "around" ? place.object : `like ${place.object}`;
    const cue = target.directObject;
    return { kind: "prerequisite", families: ["meta_broadway_musical", "meta_cinema_noir", "meta_space_mission"],
      lines: [
        `Before the ${cue}, wandering ${motif}. Quite a walk-on for the opening act.`,
        `Status before the ${cue}: wandering ${motif}. The routine comes with a character setting.`,
        `Imaginary startup report before the ${cue}: movement enabled. Style: wandering ${motif}.`,
      ] };
  }
  if (link?.marker === "every time" && target?.actorSurface && object &&
      /^(?:do\w*|perform\w*)$/i.test(source.predicate) && /\b(?:dance|salute|bow|song)$/i.test(object) &&
      /^(?:arriv\w*|appear\w*|start\w*|finish\w*)$/i.test(target.predicate)) {
    const cue = target.clauseSpan;
    return { kind: "repetition", families: ["meta_broadway_musical", "meta_rock_concert", "meta_space_mission"],
      lines: [
        `Every time ${cue}, there’s ${object}. A dependable opening number.`,
        `A critic would call ${object} wonderfully predictable: it comes on every time ${cue}.`,
        `Instruction manual for the routine: every time ${cue}, the output is ${object}. No separate dance switch required.`,
      ] };
  }
  if (link?.marker === "while" && target && !target.negation && /^tast\w*$/i.test(source.predicate) &&
      source.frequency && /\btimes\b/i.test(source.frequency) && object &&
      /^(?:cook\w*|bak\w*|mak\w*|prepar\w*)$/i.test(target.predicate)) {
    const frequency = source.frequency;
    const activity = target.clauseSpan;
    return { kind: "repetition", anchors: [object, frequency, activity], families: ["meta_culinary_minimalism", "meta_michelin_inspector", "meta_high_court"],
      lines: [
        `Tasting ${object} ${frequency} while ${activity}? That’s a recipe with a thorough tasting panel.`,
        `An imaginary inspector’s notes on ${object}: tasted ${frequency} while ${activity}. Every round got a hearing.`,
        `If ${object} needed a formal verdict, tasting it ${frequency} while ${activity} would make for a very complete record.`,
      ] };
  }
  if (link?.type === "coordination" && target && !target.negation &&
      /^(?:burp\w*|hiccup\w*|mutter\w*|hum\w*|snor\w*)$/i.test(source.predicate) &&
      /^(?:burp\w*|hiccup\w*|mutter\w*|hum\w*|snor\w*)$/i.test(target.predicate) &&
      !source.directObject && !target.directObject && target.prepPhrase && target.intensity) {
    const accompaniment = target.clauseSpan;
    return { kind: "interference", families: ["meta_rock_concert", "meta_public_broadcasting", "meta_broadway_musical"],
      lines: [
        `${source.clauseSpan} and ${accompaniment}. The soundtrack has rather more than one instrument.`,
        `Soundcheck lineup: ${source.clauseSpan} plus ${accompaniment}. No need to turn it up.`,
        `If ${source.clauseSpan} and ${accompaniment} went on a playbill, both sounds would get a credit.`,
      ] };
  }
  if (link?.marker.toLowerCase() === "without" && target?.execution === "omitted" && object &&
      /^(?:clos\w*|lock\w*|fasten\w*|seal\w*)$/i.test(target.predicate) && target.directObject) {
    const step = target.clauseSpan.replace(/^([a-z]+ing) ([a-z-]+)$/i, "$1 the $2");
    const scene = source.clauseSpan;
    return { kind: "omission", families: ["meta_broadway_musical", "meta_banking_treasury", "meta_space_mission"],
      lines: [
        `${scene}. The ending, ${step}, was left open.`,
        `Two entries on the scorecard: ${scene}, done. ${step.charAt(0).toUpperCase() + step.slice(1)}, still to do.`,
        `Imagine the credits for ${scene}. One scene was cut from the final edit: ${step}.`,
      ] };
  }
  if (link?.marker.toLowerCase() === "without" && target?.execution === "omitted" && object &&
      /^finish\w*$/i.test(source.predicate) && /^asking$/i.test(target.predicate)) {
    return { kind: "omission", families: ["meta_broadway_musical", "meta_fictional_administration", "meta_high_court"],
      lines: [
        `${object}, finished without asking. The question never made it to the table.`,
        `A vote on ${object}? The ballot disappeared. Finished without asking.`,
        `Picture a press conference about ${object}, already finished without asking. The question arrives after dessert.`,
      ] };
  }
  if (link?.marker.toLowerCase() === "after" && target && !target.negation && !target.directObject &&
      object && source.physicalState && place && /^(?:dropp\w*|leav\w*)$/i.test(source.predicate) &&
      /^(?:location|destination)$/.test(source.prepRole || "") && !source.actorSurface) {
    const location = `${place.prep} ${place.object}`;
    const activity = target.clauseSpan;
    return { kind: "substitution", families: ["meta_fictional_administration", "meta_postal_service", "meta_art_gallery"],
      lines: [
        `After ${activity}, ${object} took the floor. Literally, ${location}.`,
        `Delivery note after ${activity}: ${object}, left ${location}. Destination listed simply: floor.`,
        `Picture a curator labelling ${object} ${location} as the closing exhibit after ${activity}.`,
      ] };
  }
  if (link?.type === "temporal_sequence" && object && target?.time?.startsWith("after ") &&
      /^(?:pick\w*|choos\w*|chose|select\w*)$/i.test(source.predicate) &&
      /\b(?:falls?|fell) (?:fast )?asleep\b/i.test(target.clauseSpan) && !source.actorSurface) {
    const interval = target.time.slice(6);
    return { kind: "incomplete", families: ["meta_broadway_musical", "meta_public_broadcasting", "meta_space_mission"],
      lines: [
        `Pick ${object}, fall asleep after ${interval}. A very short second act.`,
        `Tonight’s schedule: pick ${object}, then sign off after ${interval} by falling asleep.`,
        `Imagine Mission Control confirming the choice of ${object}, then losing the waking crew after ${interval}.`,
      ] };
  }
  if (link?.type === "temporal_simultaneous" && target && !target.negation &&
      /^ready$/i.test(source.predicate) && place && target.duration && target.actorSurface &&
      /^partner$/i.test(target.actorSurface) && !source.actorSurface) {
    const position = `${place.prep} ${place.object}`;
    const otherActivity = target.clauseSpan.replace(/^partner /i, "").replace(/ for .+$/i, "");
    return { kind: "disproportion", families: ["meta_airline_flight", "meta_public_broadcasting", "meta_space_mission"],
      lines: [
        `Ready ${position}? The partner ${otherActivity} for ${target.duration}. Two very different departure clocks.`,
        `Departure board: ready ${position}. Partner ${otherActivity} for ${target.duration}. Boarding time and departure time have parted company.`,
        `Imagine Mission Control: ready ${position}, while partner ${otherActivity} for ${target.duration}. Somebody keep the countdown on hold.`,
      ] };
  }
  if (link?.type === "temporal_simultaneous" && target && !target.negation && object &&
      /^(?:ask\w*|speak\w*|talk\w*)$/i.test(source.predicate) && /^(?:wear\w*)$/i.test(target.predicate) &&
      /^(?:noise[- ]cancell?ing|sound[- ]blocking)\b/i.test(target.directObject || "") && target.actor === "self") {
    return { kind: "interference", families: ["meta_public_broadcasting", "meta_monastery_retreat", "meta_space_mission"],
      lines: [
        `${object} while I’m wearing ${target.directObject}. Two perfectly good ideas with opposite jobs.`,
        `Imaginary radio test: ${object} on the air while I’m wearing ${target.directObject}. The signal and the filter are both on duty.`,
        `Picture a summit between ${object} and the ${target.directObject} I’m wearing. The agenda has only one word: volume.`,
      ] };
  }
}

export function generateRelationshipExperiment(situation: VerifiedSituation, bound = bindSituation(situation.raw), allowLegacyPlan = true):
  | { outcome: "playful"; incongruity: BehavioralRelationship; angles: Record<Tone, Angle> }
  | { outcome: "reflection" | "unavailable"; reason: string } {
  if (bound.outcomeType === "respectful_reflection") {
    return { outcome: "reflection", reason: "Shared safety gate" };
  }

  const grounded = bound.outcomeType === "playful_angles" ? composeGroundedGraph(situation) : undefined;
  if (grounded) {
    const ids = ["mech_harmless_personification", "mech_observational_parody", "mech_comic_escalation"] as const;
    const result = grounded.lines.map((line, index) => ({
      text: line.charAt(0).toUpperCase() + line.slice(1),
      mechanism: ids[index], metaphorFamily: grounded.families[index],
    }));
    const [gentle, playful, exaggerated] = result;
    if (new Set(grounded.families).size === tones.length &&
        result.every((angle) => (grounded.anchors || []).every((anchor) => angle.text.toLowerCase().includes(anchor.toLowerCase()))) &&
        result.every((angle, index) => mechanisms[ids[index]].tones.some((tone) => tone === tones[index]) &&
        mechanisms[ids[index]].sens.some((level) => level === bound.sensitivity) && metaphors[grounded.families[index]]) &&
        validateReframeQuality({ gentle: gentle.text, playful: playful.text, exaggerated: exaggerated.text }, bound).isValid) {
      return { outcome: "playful", incongruity: grounded.kind, angles: { gentle, playful, exaggerated } };
    }
  }

  if (!allowLegacyPlan) return { outcome: "unavailable", reason: "Unsupported event relationship" };

  // Explicit source links precede older pattern-specific deductions.
  const [link] = situation.relations;
  if (!link) {
    return { outcome: "unavailable", reason: "One verified central relationship is required" };
  }
  const source = situation.events.find(({ id }) => id === link.sourceEventId);
  const target = situation.events.find(({ id }) => id === link.targetEventId);
  if (!source || !target || source.id === target.id || !source.clauseSpan.trim() || !target.clauseSpan.trim()) {
    return { outcome: "unavailable", reason: "Missing verified event roles" };
  }
  if (link.marker.toLowerCase() === "without") {
    return { outcome: "unavailable", reason: "Unsupported event relationship" };
  }
  const contrast = situation.context?.behavioralContrast;
  const incongruity = contrast?.sourceEventId === source.id && contrast.targetEventId === target.id
    ? contrast.kind : identifyBehavioralRelationship(source, target, link, bound.humorOpportunity);
  if (!incongruity) return { outcome: "unavailable", reason: "Unsupported event relationship" };

  const facts: Required<Pick<FactualProposition, "primaryAction" | "subsequentAction">> = {
    primaryAction: source.clauseSpan,
    subsequentAction: target.clauseSpan,
  };
  const kind = incongruity;
  const family: Incongruity = kind === "disproportion" ? "disproportion" :
    ["omission", "incomplete"].includes(kind) ? "incomplete" : "contradiction";
  const plans = perspectives[family];
  const skipped = target.negation && target.frequency === "never";
  const sourceForm = source.sourceForm && target.sourceForm;
  function realize(tone: Tone): Angle | undefined {
    const plan = plans[tone];
    const mechanism = mechanisms[plan.mechanism];
    const permittedTone = mechanism.tones.some((allowed) => allowed === tone) ||
      constructionMetadata.some((entry) => entry.mech === plan.mechanism && entry.t === tone &&
        entry.sens.some((allowed) => allowed === bound.sensitivity));
    if (!permittedTone || !mechanism.sens.some((level) => level === bound.sensitivity) || !metaphors[plan.metaphorFamily]) {
      return undefined;
    }
    const text = sourceForm
      ? realizeLinkedClause(kind, tone, facts.primaryAction, link.marker, facts.subsequentAction)
      : plan.realize(facts.primaryAction, facts.subsequentAction, skipped);
    return {
      mechanism: plan.mechanism,
      metaphorFamily: plan.metaphorFamily,
      text,
    };
  }

  const [gentle, playful, exaggerated] = tones.map(realize);
  if (!gentle || !playful || !exaggerated) {
    return { outcome: "unavailable", reason: "No compatible humour plan" };
  }
  if (sourceForm && !tones.every((tone, index) => preservesRelationship(
    [gentle, playful, exaggerated][index].text, kind, tone,
    facts.primaryAction, link.marker, facts.subsequentAction,
  ))) {
    return { outcome: "unavailable", reason: "A perspective lost the central behavioural relationship" };
  }
  const quality = validateReframeQuality({
    gentle: gentle.text,
    playful: playful.text,
    exaggerated: exaggerated.text,
  }, bound);
  if (!quality.isValid) return { outcome: "unavailable", reason: quality.issues.join(", ") };
  return { outcome: "playful", incongruity, angles: { gentle, playful, exaggerated } };
}

// Scalar plans anchor their payoffs in the observed dimension. Placement
// plans can use the grounded object and location without quoting the clause.
const scalarFrames = {
  acoustic: [
    ["Even the volume knob might ask for a quieter shift.", "meta_public_broadcasting"],
    ["Give that performance a soundcheck and its own mixing desk.", "meta_rock_concert"],
    ["Imagine the sound engineer negotiating a ceasefire with the volume dial.", "meta_diplomatic_treaty"],
  ],
  slow: [
    ["That's a pace a sundial could keep up with.", "meta_zen_temple"],
    ["At that pace, the progress bar could take a coffee break.", "meta_public_broadcasting"],
    ["Imagine the slow-motion crew asking if they can speed up the footage.", "meta_broadway_musical"],
  ],
  fast: [
    ["The stopwatch barely has time to get comfortable.", "meta_olympic_gymnastics"],
    ["The replay might need its own slow-motion setting.", "meta_sports_broadcasting"],
    ["Imagine a race commentator asking for the entire performance in slow motion.", "meta_sports_broadcasting"],
  ],
  recurring: [
    ["The encore seems to have negotiated a regular slot.", "meta_broadway_musical"],
    ["Apparently the repeat button is doing overtime.", "meta_public_broadcasting"],
    ["Imagine printing a season ticket for the next round.", "meta_sports_broadcasting"],
  ],
  duration: [
    ["That deserves its own square on the calendar.", "meta_fictional_administration"],
    ["An imaginary programme would schedule an intermission.", "meta_broadway_musical"],
    ["Imagine the announcer calling it a limited series and scheduling the finale separately.", "meta_public_broadcasting"],
  ],
  quantity: [
    ["That's enough to make the tally counter stretch first.", "meta_fictional_administration"],
    ["At that scale, the tally might need its own clipboard.", "meta_fictional_administration"],
    ["Imagine an inventory team asking for a second shift just to finish counting.", "meta_fictional_administration"],
  ],
} as const;

export function generateScalarAngles(
  event: CanonicalSemanticParse["events"][number],
  bound: ReturnType<typeof bindSituation>,
  background?: CanonicalSemanticParse["events"][number],
  link?: CanonicalInterEventRelation,
) {
  const afterPredicate = event.clauseSpan.slice(
    event.clauseSpan.toLowerCase().indexOf(event.predicate.toLowerCase()) + event.predicate.length,
  ).trim();
  const competingFinite = /^keeps?$/i.test(event.predicate) &&
    afterPredicate.match(/^([a-z]+s) (?!(?:in|on|at|by|near|inside|beside|next|under|for|every|all)\b)/i)?.[1];
  if (bound.outcomeType !== "playful_angles" || event.negation ||
      (competingFinite && getIndexedPredicateCandidates(competingFinite).length > 0) ||
      ["omitted_forgotten", "negated", "refused", "avoided"].includes(event.polarity) ||
      /\b(?:but|while|before|after|because|instead|than|not|without|if|rarely|never)\b/i.test(event.clauseSpan)) return;
  if (link && (!background || link.type !== "temporal_simultaneous" || !event.frequency ||
      background.negation || /\b(?:trying|interrupt\w*|cannot|can’t|can.t|disturb\w*|distract\w*)\b/i.test(background.clauseSpan))) return;
  const acoustic = /(?:loud(?:ly)?|(?:full|maximum|high) volume)$/i.test(event.intensity ?? "");
  const excessive = bound.actionPolarity === "excessive" ||
    /\b(?:far too|way too|extremely|unusually|painfully|very|really)\b/i.test(event.clauseSpan);
  const scale = acoustic ? "acoustic" : event.speed && excessive
    ? (/slowly$/i.test(event.speed) ? "slow" : "fast")
    : event.frequency && !/^(?:often|always)$/i.test(event.frequency) ? "recurring"
    : event.duration && excessive ? "duration"
    : event.quantity?.count && excessive ? "quantity" : undefined;
  const fact = (background && link ? `${event.clauseSpan} ${link.marker} ${background.clauseSpan}` : event.clauseSpan).trim();
  const observation = !link && (emptyAudienceAngles(event) || placementAngles(event, bound));
  if ((!observation && !scale) || !fact || /[.!?]/.test(fact) || fact.split(/\s+/).length > 18) return;
  const mechanismIds = [
    "mech_harmless_personification",
    "mech_observational_parody",
    "mech_comic_escalation",
  ] as const;
  if (!mechanismIds.every((id) => mechanisms[id].sens.some((level) => level === bound.sensitivity))) return;
  if (observation) return { ...observation, mechanismIds: [...mechanismIds] };
  if (!scale) return;
  const [[gentle, gFamily], [playful, pFamily], [exaggerated, eFamily]] = scalarFrames[scale];
  const source = fact.charAt(0).toUpperCase() + fact.slice(1);
  const trailingFrequency = scale === "recurring" && !background && event.frequency &&
    source.toLowerCase().endsWith(` ${event.frequency.toLowerCase()}`) &&
    /^for the /i.test(event.frequency) ? event.frequency : undefined;
  const punctuate = (payoff: string) => event.actorSurface ? `${source}. ${payoff}` : `${source}? ${payoff}`;
  return {
    angles: {
      gentle: punctuate(gentle),
      playful: trailingFrequency
        ? `${source.slice(0, -trailingFrequency.length - 1)}? ${trailingFrequency.charAt(0).toUpperCase()}${trailingFrequency.slice(1)}. ${playful}`
        : punctuate(playful),
      exaggerated: punctuate(exaggerated),
    },
    scale,
    mechanismIds: [...mechanismIds],
    families: [gFamily, pFamily, eFamily],
  };
}

/** An explicitly unattended performance gives each tone a different audience role. */
function emptyAudienceAngles(event: CanonicalSemanticParse["events"][number]) {
  const location = event.prepPhrase;
  const performance = event.directObject?.match(/^(.+?) (playing|broadcasting|performing)$/i);
  if (!performance || !/^(?:leave|keep)$/.test(event.predicateLemma) ||
      !location || !/^(?:to|in)$/i.test(location.prep) || !/^(?:an?|the) empty [a-z]+$/i.test(location.object)) return;
  const [, performer, activity] = performance;
  if (!/^[\w'’-]+(?: [\w'’-]+){0,5}$/.test(performer)) return;
  const scene = `${performer} ${activity} ${location.prep} ${location.object}`;
  return {
    angles: {
      gentle: `With ${scene}, at least nobody needs to find their seat.`,
      playful: `Tonight’s audience report: ${scene}. Plenty of seats still available.`,
      exaggerated: `Imagine a standing ovation for ${scene}, performed entirely by the empty seats.`,
    },
    scale: "empty_audience",
    families: ["meta_broadway_musical", "meta_public_broadcasting", "meta_broadway_musical"],
  };
}

/** The observed object/place contrast is the premise of every perspective. */
function placementAngles(event: CanonicalSemanticParse["events"][number], bound: ReturnType<typeof bindSituation>) {
  const designated = ["object_displacement", "empty_container_fridge"].includes(bound.humorOpportunity);
  const stalled = bound.humorOpportunity === "unstarted_appliance" &&
    event.physicalState && event.duration;
  const leaving = /^(?:leave|drop|put|set|store|keep|park)$/.test(event.predicateLemma);
  const object = event.directObject;
  const location = event.prepPhrase;
  if ((!designated && !stalled) || !leaving || !object || !location ||
      !["destination", "location"].includes(event.prepRole ?? "") ||
      !/^[\w'’-]+(?: [\w'’-]+){0,6}$/.test(object) ||
      !/^[\w'’-]+(?: [\w'’-]+){0,5}$/.test(location.object)) return;
  const site = `${location.prep} ${location.object}`;
  const focus = event.quantity ? `${event.quantity.value} ${object}` : object;
  const display = focus.charAt(0).toUpperCase() + focus.slice(1);
  const returned = /\bback\s+(?:in|inside|into|on|onto)\b/i.test(event.clauseSpan);
  const position = `${returned ? "back " : ""}${site}${event.duration
    ? ` ${event.duration.startsWith("all ") || event.duration === "overnight" ? "" : "for "}${event.duration}`
    : ""}`;
  if (returned && event.physicalState?.toLowerCase() === "empty") {
    return {
      angles: {
        gentle: `${display} ${position}? Even the empties have a return address.`,
        playful: `Imagine a returns desk that sends ${focus} straight ${position}, no refill required.`,
        exaggerated: `Picture the postal service delivering ${focus} ${position} with a big stamp marked “Contents: none”.`,
      },
      scale: "empty_return",
      families: ["meta_postal_service", "meta_fictional_administration", "meta_postal_service"],
    };
  }
  if (stalled) {
    return {
      angles: {
        gentle: `${display} ${position}? The waiting room seems to have become the main attraction.`,
        playful: `Imagine ${focus} ${position} with a ticket number and a very long wait for service.`,
        exaggerated: `An imaginary announcer could call ${focus} ${position} a full-length waiting-room drama.`,
      },
      scale: "stalled_state",
      families: ["meta_fictional_administration", "meta_fictional_administration", "meta_public_broadcasting"],
    };
  }
  return {
    angles: {
      gentle: `${display} ${position}? Apparently that spot comes with free parking.`,
      playful: `Imagine the property listing: ${focus} ${position}, now with a very unconventional address.`,
      exaggerated: `On an imaginary floor plan, ${focus} ${position} would get a wing of its own.`,
    },
    scale: "placement",
    families: ["meta_fictional_administration", "meta_postal_service", "meta_expedition_travel"],
  };
}

type CreativeLens = {
  metaphor: keyof typeof metaphors;
  image: number;
  line: (scene: string, image: string, roles: readonly string[]) => string;
};

// These are grammar adapters for source-side metaphor images. Scene text is
// always grounded. The adapters never interpret a construction's prose as fact.
const creativeLenses: Record<string, readonly CreativeLens[]> = {
  delay: [
    { metaphor: "meta_broadway_musical", image: 0, line: (_s, k, [decision]) => `Our decision about ${decision} has an unusually long ${k}.` },
    { metaphor: "meta_space_mission", image: 0, line: (_s, k, [decision]) => `Imaginary launch update: the ${k} to deciding ${decision} is still on hold.` },
    { metaphor: "meta_archaeological_dig", image: 0, line: (_s, k, [decision]) => `At this rate, future historians might need ${k} to tell when we began deciding ${decision}.` },
  ],
  force: [
    { metaphor: "meta_olympic_gymnastics", image: 0, line: (_s, k, [action, target, effect]) => target ? `If the ${target} ${effect} during ${action}, the judges might raise the ${k}.` : `${_s}? The judges might raise the ${k}.` },
    { metaphor: "meta_construction_site", image: 2, line: (s, k) => `Imaginary inspection: ${s}. Check ${k} before the next round.` },
    { metaphor: "meta_weather_meteorology", image: 2, line: (_s, k, [action, target, effect]) => target ? `Fictional tremor ${k}: the ${target} ${effect} during ${action}.` : `A fictional local ${k}: ${_s}. Vigorous conditions in a very small area.` },
  ],
  temperature: [
    { metaphor: "meta_weather_meteorology", image: 2, line: (_s, k, [adjustment, result]) => `Indoor weather ${k}: ${adjustment ? `${adjustment} until ${result}` : _s}.` },
    { metaphor: "meta_expedition_travel", image: 0, line: (_s, k, [adjustment, result]) => adjustment ? `Imagine needing ${k} indoors after ${adjustment} until ${result}.` : `${_s}? Imagine setting up ${k} before exploring any farther.` },
    { metaphor: "meta_public_broadcasting", image: 2, line: (_s, k, [adjustment, result]) => `Fictional ${k}: ${adjustment ? `${result} after ${adjustment}` : _s}. This is a remarkably local forecast.` },
  ],
  persistence: [
    { metaphor: "meta_historical_monument", image: 1, line: (s, k) => `${s}? That's practically an ${k}.` },
    { metaphor: "meta_rock_concert", image: 1, line: (s, k) => `Tonight's unlikely ${k}: ${s}. The programme might run a little long.` },
    { metaphor: "meta_banking_treasury", image: 2, line: (s, k) => `Picture an imaginary ${k}: ${s}. Someone would have to account for every hour.` },
  ],
  contrast: [
    { metaphor: "meta_broadway_musical", image: 0, line: (_s, k, [action, setting]) => `There’s an unexpected ${k} in ${setting}: ${action}.` },
    { metaphor: "meta_sports_broadcasting", image: 2, line: (_s, k, [action, setting]) => `If ${setting} had a dress code for sound, ${action} would give the ${k} something to rule on.` },
    { metaphor: "meta_rock_concert", image: 0, line: (_s, k, [action, setting]) => `Picture ${action} in ${setting} with a ${k} reserved for the unexpected act.` },
  ],
  spacing: [
    { metaphor: "meta_broadway_musical", image: 0, line: (_s, k, [series, spacing]) => `${series}, ${spacing} apart? That's a whole ${k}.` },
    { metaphor: "meta_rock_concert", image: 1, line: (_s, k, [series, spacing]) => `The ${series} have an elaborate ${k} schedule: one cue every ${spacing}.` },
    { metaphor: "meta_space_mission", image: 0, line: (_s, k, [series, spacing]) => `Imagine a control room running a separate ${k} for each of the ${series}, all ${spacing} apart.` },
  ],
  remnant: [
    { metaphor: "meta_culinary_minimalism", image: 4, line: (_s, k, [item, destination, remainder]) => `${item} back ${destination} with ${remainder}? A ${k} with its own parking space.` },
    { metaphor: "meta_art_gallery", image: 1, line: (_s, k, [item, destination, remainder]) => `Imaginary ${k}: ${remainder} of ${item}, put back ${destination} for display.` },
    { metaphor: "meta_banking_treasury", image: 2, line: (_s, k, [item, destination, remainder]) => `Imagine an ${k} of the returned ${item} ${destination}. The entire balance: ${remainder}.` },
  ],
  repeated_task: [
    { metaphor: "meta_olympic_gymnastics", image: 0, line: (_s, k, [task, repetitions, timing]) => `${task} ${repetitions} ${timing}? The judges could raise the ${k} for consistency alone.` },
    { metaphor: "meta_broadway_musical", image: 0, line: (_s, k, [task, repetitions, timing]) => `A little ${k}: ${task} ${repetitions} ${timing}. At least nobody has to learn a new part.` },
    { metaphor: "meta_public_broadcasting", image: 2, line: (_s, k, [task, repetitions, timing]) => `Fictional ${k}: ${task} ${repetitions} ${timing}. Yes, we're staying with this story.` },
  ],
  placed_state: [
    { metaphor: "meta_art_gallery", image: 1, line: (_s, k, [item, place]) => `The ${k} for ${item} ${place}: please leave in its original condition.` },
    { metaphor: "meta_postal_service", image: 1, line: (_s, k, [item, place]) => `A ${k} with one update: ${item} ${place}.` },
    { metaphor: "meta_fictional_administration", image: 0, line: (_s, k, [item, place]) => `The ${k} could file ${item} ${place} under “pending”.` },
  ],
  deadline: [
    { metaphor: "meta_space_mission", image: 0, line: (_s, k, [task, interval, deadline]) => `${task} ${interval} before ${deadline}? That's a short ${k}.` },
    { metaphor: "meta_olympic_gymnastics", image: 0, line: (_s, k, [task, interval, deadline]) => `An imaginary judge might raise the ${k} for ${task} with ${interval} left before ${deadline}.` },
    { metaphor: "meta_public_broadcasting", image: 2, line: (_s, k, [task, interval, deadline]) => `Fictional ${k}: ${task} has a live window of ${interval} before ${deadline}. Please hold the closing credits.` },
  ],
};

type CreativeEvidence = { contrast: string; roles: readonly string[] };
type Event = CanonicalSemanticParse["events"][number];

function creativeEvidence(event: Event, bound: ReturnType<typeof bindSituation>, link?: CanonicalInterEventRelation, related?: Event): CreativeEvidence | undefined {
  const scene = event.clauseSpan;
  if (event.execution === "asserted" && event.actorSurface) {
    if (link && related && !related.negation &&
        (related.execution === "asserted" || (link.marker.toLowerCase() === "before" &&
          related.execution === "unconfirmed" && related.actor === event.actor)) &&
        /^(?:while|before|after)$/i.test(link.marker) && event.frequency &&
        /^(?:twice|(?:[2-9]|[1-9]\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) times)$/i.test(event.frequency)) {
      const actor = event.actorSurface + " ";
      const task = scene.toLowerCase().startsWith(actor.toLowerCase()) && scene.toLowerCase().endsWith(event.frequency.toLowerCase())
        ? scene.slice(actor.length, -event.frequency.length).trim() : undefined;
      if (task && event.directObject) {
        return { contrast: "repeated_task", roles: [`${event.actorSurface} ${task}`, event.frequency, `${link.marker} ${related.clauseSpan}`] };
      }
    }
    const location = event.prepPhrase;
    const state = event.physicalState;
    const object = event.directObject;
    if (!link && object && state && location &&
        /^(?:leave|put|place|store|keep|drop)$/.test(event.predicateLemma) &&
        /^(?:sticky|dirty|wet|damp|empty|unwashed)$/i.test(state) &&
        ["location", "destination"].includes(event.prepRole || "") &&
        /^[\w'’-]+(?: [\w'’-]+){0,6}$/.test(object) &&
        /^[\w'’-]+(?: [\w'’-]+){0,5}$/.test(location.object)) {
      const item = [event.quantity?.value, object, object.toLowerCase().split(" ").includes(state.toLowerCase()) ? undefined : state]
        .filter(Boolean).join(" ");
      const returned = new RegExp(`\\bback ${location.prep}\\b`, "i").test(scene);
      const place = [returned ? "back" : undefined, location.prep, location.object, event.time?.toLowerCase()].filter(Boolean).join(" ");
      return { contrast: "placed_state", roles: [item, place] };
    }
  }
  if (link) {
    const timedTask = scene.match(/^(\w+ing .+?) ((?:[1-9]\d*|one|two|three|four|five|six|seven|eight|nine|ten) minutes?)$/i);
    if (related && link.marker.toLowerCase() === "before" && timedTask &&
        /\b(?:arrives?|departs?|leaves?|starts?|begins?)$/i.test(related.clauseSpan) && !related.negation) {
      return { contrast: "deadline", roles: [...timedTask.slice(1), related.clauseSpan] };
    }
    return;
  }
  const shaking = scene.match(/^(\w+ing) (?:the )?([\w -]+) so hard it (shakes|rattles)$/i);
  if (shaking) return { contrast: "force", roles: shaking.slice(1) };
  if (/\b(?:so|too) (?:hard|forcefully|vigorously)\b/i.test(scene) && /\b(?:shakes?|shook|rattles?|rattled)\b/i.test(scene)) return { contrast: "force", roles: [] };
  const temperature = scene.match(/^(\w+ing .+?) until (.+? (?:freezing|sweltering|boiling|icy))$/i);
  if (temperature) return { contrast: "temperature", roles: temperature.slice(1) };
  if (/\buntil\b/i.test(scene) && /\b(?:freezing|sweltering|boiling|icy)\b/i.test(scene)) return { contrast: "temperature", roles: [] };
  const spacing = event.quantity?.count && event.quantity.count >= 3 &&
    scene.match(/^sets? (.+?) (\w+(?:-\w+)? (?:seconds|minutes|hours)) apart$/i);
  if (spacing) return { contrast: "spacing", roles: spacing.slice(1) };
  const remainder = scene.match(/^puts? ([\w -]+?) back ((?:in|inside|into) [\w -]+?) with ((?:one |a )?(?:tiny |small )?(?:sip|drop|bite|spoonful)) left$/i);
  if (remainder) return { contrast: "remnant", roles: remainder.slice(1) };
  if (event.duration && /^(?:all (?:day|night|evening)|overnight)$/i.test(event.duration)) {
    return { contrast: "persistence", roles: [] };
  }
  const sharedDecision = scene.match(/^we take forever (?:deciding|choosing) ((?:what|where|when|how|whether) .+)$/i);
  if (sharedDecision && bound.actionPolarity === "delayed") return { contrast: "delay", roles: sharedDecision.slice(1) };
  if (bound.humorOpportunity === "context_interruption" && event.directObject && event.prepPhrase &&
      /\b(?:serious|quiet|silent|formal)\b/i.test(event.prepPhrase.object)) {
    const contrast = scene.match(/^(\w+ing .+?) (?:in|during) (.+)$/i);
    if (contrast) return { contrast: "contrast", roles: contrast.slice(1) };
  }
}

const indexedConstructions: Readonly<Record<string, readonly string[]>> =
  RUNTIME_KNOWLEDGE_BUNDLE.indexes.constructionsByOpportunity;
const creativeConstructions: Readonly<Record<string, (typeof constructionMetadata)[number]>> = constructions;
const creativeMechanisms: Readonly<Record<string, (typeof mechanisms)[keyof typeof mechanisms] | undefined>> = mechanisms;

/** Retrieve creative intent for each tone while using only the grounded scene as literal content. */
export function generateKnowledgeAngles(event: Event, bound: ReturnType<typeof bindSituation>, link?: CanonicalInterEventRelation, related?: Event,
  trace?: (stage: "creative_scope" | "no_creative_contrast" | "no_compatible_delivery") => void) {
  if (bound.outcomeType !== "playful_angles" || event.negation ||
      ["avoided", "refused", "negated", "omitted_forgotten"].includes(event.polarity)) {
    trace?.("creative_scope");
    return;
  }
  // The existing temperature plan accepts an until-clause as one observed
  // scene. Reassemble its source wording for realization only.
  const observedEndpoint = link?.marker.toLowerCase() === "until" && related && !related.negation;
  const sceneEvent = observedEndpoint ? { ...event, clauseSpan: `${event.clauseSpan} ${link.marker} ${related.clauseSpan}` } : event;
  const evidence = creativeEvidence(sceneEvent, bound, observedEndpoint ? undefined : link, related);
  if (!evidence) {
    trace?.("no_creative_contrast");
    return;
  }
  const { contrast, roles } = evidence;
  const scene = sceneEvent.clauseSpan.trim();
  const context = related && link && !observedEndpoint ? `${scene} ${link.marker} ${related.clauseSpan}` : scene;
  if (scene.split(/\s+/).length > 17 || context.split(/\s+/).length > 22 ||
      /[.!?]|\b(?:not|never|without|except|instead)\b/i.test(context)) {
    trace?.("creative_scope");
    return;
  }

  const normalizedScene = scene.toLowerCase();
  const isSource = (phrase: string | undefined) => Boolean(phrase && normalizedScene.includes(phrase.toLowerCase()));
  const roleTypes = new Set(Object.values(bound.boundRoles).map(({ conceptType }) => conceptType));
  const groundedRole = (role: string) => isSource(bound.boundRoles[role]?.surfaceText) ||
    (role === "target" && isSource(event.directObject)) ||
    ((role === "context" || role === "location") && isSource(event.prepPhrase?.object));
  const families = creativeLenses[contrast];
  const opportunities = contrast === "placed_state" ? ["object_displacement", "empty_container_fridge"] :
    contrast === "repeated_task" ? ["compositional_habit"] : [];
  const keys = [...new Set([bound.humorOpportunity, ...opportunities]
    .flatMap((opportunity) => indexedConstructions[opportunity] ?? []))];
  const used = new Set<string>();
  const picks = tones.map((tone, toneIndex) => {
    const candidates = keys.flatMap((key) => {
      const construction = creativeConstructions[key];
      if (!construction || construction.t !== tone || !construction.sens.some((s) => s === bound.sensitivity) ||
          !construction.pols.some((p) => p === bound.actionPolarity) || !construction.req.every(groundedRole)) return [];
      const mechanism = creativeMechanisms[construction.mech];
      if (!mechanism || !mechanism.sens.some((s) => s === bound.sensitivity)) return [];
      if (opportunities.length && !["mech_observational_parody", "mech_harmless_personification",
        "mech_timing_anticlimax"].includes(mechanism.id)) return [];
      const rank = Number(mechanism.frames.some((f) => f === bound.frameId)) * 3 +
        Number(!used.has(construction.fam)) * 2 + Number(!used.has(construction.mech)) +
        Number(mechanism.types.some((type) => roleTypes.has(type)));
      return [{ construction, mechanism, rank }];
    }).sort((left, right) => right.rank - left.rank);
    const candidate = candidates[0];
    if (!candidate) return undefined;
    const { construction, mechanism } = candidate;
    used.add(construction.fam);
    used.add(construction.mech);
    // Associate compatible mechanism families where metadata supplies one.
    // The default is contrast-specific because some legacy mechanisms share
    // a placeholder culinary family regardless of what they actually do.
    const available = families.filter(({ metaphor }) => !used.has(metaphor));
    const lens = available.find(({ metaphor }) => mechanism.fams.some((id) => id === metaphor)) ??
      (available.includes(families[toneIndex]) ? families[toneIndex] : available[0]);
    if (!lens) return undefined;
    used.add(lens.metaphor);
    const metaphor = metaphors[lens.metaphor];
    const image = metaphor.keys[lens.image];
    if (!image) return undefined;
    const line = lens.line(scene, image, roles);
    return { text: line.charAt(0).toUpperCase() + line.slice(1), mechanism: mechanism.id, family: metaphor.id, construction: construction.id };
  });
  const [gentle, playful, exaggerated] = picks;
  if (!gentle || !playful || !exaggerated) {
    trace?.("no_compatible_delivery");
    return;
  }
  return {
    angles: { gentle: gentle.text, playful: playful.text, exaggerated: exaggerated.text },
    scale: contrast,
    families: [gentle.family, playful.family, exaggerated.family],
    mechanismIds: [gentle.mechanism, playful.mechanism, exaggerated.mechanism],
    constructionIds: [gentle.construction, playful.construction, exaggerated.construction],
  };
}
