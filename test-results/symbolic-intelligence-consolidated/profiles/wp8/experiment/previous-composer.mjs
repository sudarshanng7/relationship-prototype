import { RUNTIME_KNOWLEDGE_BUNDLE as bundle } from "../../../../../src/lib/compiled-knowledge-data.ts";
import { identifyBehavioralRelationship } from "../../../../../src/lib/semantic-parser.ts";
import { validateCandidateIntegrity } from "../../../../../src/lib/pg-hkb-composer.ts";
import { validateReframeQuality } from "../../../../../src/lib/reframe-quality-guard.ts";

const { mechanisms, metaphors } = bundle.entities;
const asserted = (event) => event?.execution === "asserted" && !event.negation;
const lower = (text) => (text ?? "").toLowerCase();
const cap = (text) => text[0].toUpperCase() + text.slice(1);
const vocabulary = (text) => lower(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const contains = (source, span) => (" " + vocabulary(source).join(" ") + " ").includes(" " + vocabulary(span).join(" ") + " ");
const safeRole = (role, raw) => typeof role === "string" && role.trim() && !/[.!?;“”\n]/.test(role) && contains(raw, role);
const initial = (text) => text.replace(/^([A-Z])(?=[a-z])/, (letter) => letter.toLowerCase()).replace(/^i\b/, "I");
const freeze = (value) => {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};

export function factualContract(graph) {
  if (!graph?.raw || !graph.events?.length) return;
  const graphCopy = structuredClone(graph);
  const ids = new Set(graphCopy.events.map(({ id }) => id));
  if (ids.size !== graphCopy.events.length || graphCopy.relations.some((edge) =>
    !ids.has(edge.sourceEventId) || !ids.has(edge.targetEventId) || edge.sourceEventId === edge.targetEventId)) return;
  if (graphCopy.events.some(({ actorSurface, clauseSpan }) => !actorSurface || !safeRole(clauseSpan, graphCopy.raw))) return;
  return freeze(graphCopy);
}

const role = (event, value) => ({ id: event.id, value });
const loc = (event) => event.prepPhrase && `${event.prepPhrase.prep} ${event.prepPhrase.object}`;
const amount = (event) => event.quantity?.value;
const opportunity = (axis, expectation, ...roles) => ({ axis, expectation, roles });
const textRoles = (axis, expectation, event) => opportunity(axis, expectation, role(event, event.clauseSpan));

// Each operator describes an expected function separately from the observed
// spans. Its output is a relation and typed bindings, never output prose.
function existing(graph, bound) {
  const [a,b] = graph.events;
  const edge = graph.relations[0];
  const kind = edge && b && identifyBehavioralRelationship(a,b,edge,bound.humorOpportunity);
  const found = [];
  if (kind === "omission" && asserted(a) && b.execution === "omitted") {
    found.push(opportunity("omission", "a preparatory step and its omitted follow-through", role(a,a.clauseSpan),role(b,b.clauseSpan)));
  }
  if (kind === "capacity_conflict" && asserted(a) && asserted(b) && a.directObject && b.actorSurface && b.physicalState) {
    found.push(opportunity("capacity", "new object needs space where storage is already reported full", role(a,a.directObject),role(b,b.clauseSpan)));
  }
  if (kind === "disproportion" && edge?.type === "purpose" && asserted(a) && b.execution === "unconfirmed") {
    found.push(opportunity("resources", "resources support a purpose whose completion is unconfirmed", role(a,amount(a)),role(b,b.directObject)));
  }
  if (asserted(a) && a.reportedClaim && /does not count as|doesn't count as/i.test(a.reportedClaim) && !b) {
    found.push(opportunity("classification", "reported category boundary, without judging whether it is true", role(a,a.reportedClaim)));
  }
  return found;
}

const operations = [
  function resultFromForce(a,b,edge) {
    if (asserted(a) && asserted(b) && b.actorSurface && /^(?:hard enough to make|enough for)$/i.test(edge.marker)) {
      if (/rattle|shake/i.test(b.predicate)) return opportunity("physicalEffect","applied force is registered by a different object",role(a,a.clauseSpan),role(b,b.clauseSpan));
      if (/hear/i.test(b.predicate)) return opportunity("audibleReach","the sound reaches the explicitly named listener or location",role(a,a.clauseSpan),role(b,loc(b)));
    }
  },
  function occupiedSearch(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "temporal_simultaneous" || !/^(?:hunt|search|look)$/i.test(a.predicateLemma)) return;
    const sought = a.prepPhrase?.prep === "for" && a.prepPhrase.object;
    const part = b.actorSurface.replace(/^(?:one|an?|the) /i,"");
    const sameItem = sought && vocabulary(sought).some((word) => word === part.toLowerCase() || word === part.toLowerCase() + "s");
    const possessive = {he:"his",she:"her",they:"their",i:"my"}[lower(a.actorSurface)];
    if (sameItem && possessive && lower(sought).startsWith(possessive + " ") && lower(loc(b)).startsWith("in " + possessive + " ")) {
      return opportunity("search","search for a collection while one matching item is already with the searcher",role(a,sought),role(b,b.actorSurface),role(b,loc(b)));
    }
  },
  function competingActions(a,b,edge) {
    if (!asserted(a) || !asserted(b) || edge.type !== "temporal_simultaneous") return;
    if (/\bthermostat\b/.test(lower(a.directObject)) && /\bto cool down\b/.test(lower(b.clauseSpan)) && /turns? up/i.test(a.predicate)) {
      return opportunity("opposition","heating control and explicitly stated cooling purpose move in opposing directions",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (/\b(?:phone|work) call\b/i.test(b.clauseSpan) && lower(a.actorSurface) !== lower(b.actorSurface)) {
      return opportunity("overlap","two participants concurrently occupy different conversation contexts",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function statedThenObserved(a,b,edge) {
    if (asserted(a) && asserted(b) && a.reportedClaim && lower(a.actorSurface) === lower(b.actorSurface) &&
        /^(?:and then|but)$/i.test(edge.marker) &&
        (/\bany\b/i.test(a.reportedClaim) && /reject|veto/i.test(b.predicate) ||
         /\bnot want\b/i.test(a.reportedClaim) && /eat|take/i.test(b.predicate))) {
      return opportunity("claim","stated preference or openness followed by contrary behavior; a statement is not a world fact",role(a,a.reportedClaim),role(b,b.clauseSpan));
    }
  },
  function timing(a,b,edge) {
    if (asserted(a) && asserted(b) && /falls? asleep/i.test(b.predicate) && /\bopening credits\b/i.test(b.time)) {
      return opportunity("earlyExit","viewing ended before the named introductory stage finished",role(a,a.directObject),role(b,b.clauseSpan));
    }
    if (asserted(a) && b?.execution === "unconfirmed" && /laugh/i.test(a.predicate) &&
        /\bown (?:pun|joke)\b/i.test(a.clauseSpan) && edge.marker === "before") {
      return opportunity("earlyReaction","reaction before completion, same performance without assuming completion",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
    if (asserted(a) && asserted(b) && /goodbye/i.test(a.directObject) && /keeps? talking/i.test(b.predicate) && b.duration) {
      return opportunity("extendedClose","closing signal followed by stated additional duration",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function repeated(a) {
    if (!asserted(a) || !a.directObject) return;
    if (/sets?/i.test(a.predicate) && /\balarms?\b/i.test(a.directObject) && amount(a) && /\bapart\b/i.test(a.time)) {
      return opportunity("spacing","multiple alarm cues with explicit spacing, no wake-up inferred",role(a,`${amount(a)} ${a.directObject}`),role(a,a.time),role(a,a.frequency));
    }
    if (/\bsame\b/i.test(a.directObject) && a.frequency && /tell|told|replay|watch/i.test(a.predicate)) {
      return opportunity("rerun","repeated delivery of explicitly identical material",role(a,a.directObject),role(a,a.frequency));
    }
  },
  function stateAndPlace(a) {
    if (!asserted(a) || !a.directObject || !loc(a)) return;
    if (/\bempty\b/i.test(a.directObject) && /leave|put back|return/i.test(a.predicateLemma)) {
      return textRoles("empty","a container with no contents still occupies storage space",a);
    }
    if (/\b(?:sticky|dirty)\b/i.test(a.directObject) && /\b(?:tap|sink)\b/i.test(loc(a)) && /leave/i.test(a.predicateLemma)) {
      return textRoles("cleanup","used items are positioned near the means of cleaning; no omission claimed",a);
    }
    if (/\bacross\b/i.test(loc(a)) && /\b(?:doorway|entrance)\b/i.test(loc(a))) {
      return textRoles("obstruction","items in the path of a passage, without claiming actual obstruction",a);
    }
  },
  function packing(a) {
    if (asserted(a) && /pack/i.test(a.predicateLemma) && amount(a) && /\b(?:shirts|outfits|shoes)\b/i.test(a.directObject) &&
        /\bone (?:night|day)\b/i.test(loc(a))) {
      return opportunity("packing","inventory contrasted with a short explicit itinerary, no use of items presumed",role(a,`${amount(a)} ${a.directObject}`),role(a,loc(a)));
    }
  },
  function leftover(a) {
    if (asserted(a) && /put back|return/i.test(a.predicateLemma) && /only .* left/i.test(amount(a))) {
      return opportunity("remnant","a tiny reported remainder receives a full container's storage",role(a,a.directObject),role(a,amount(a)));
    }
  },
  function pendingState(a,b) {
    if (!asserted(a) || !asserted(b) || !b.physicalState || !/leave/i.test(b.predicateLemma)) return;
    if (/off|greasy/i.test(b.physicalState)) return opportunity("residue","action leaves a specified component in a contrasting state",role(a,a.clauseSpan),role(b,b.clauseSpan));
  },
  function anticipatoryRepetition(a,b,edge) {
    if (asserted(a) && b?.execution === "unconfirmed" && edge.marker === "before" &&
        /\btimes\b/i.test(a.frequency) && /taste|check|try/i.test(a.predicate)) {
      return opportunity("rehearsal","repeated previews before an explicitly subsequent action; subsequent completion unconfirmed",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function purposefulResources(a,b,edge) {
    if (asserted(a) && b?.execution === "unconfirmed" && !b.negation && edge.type === "purpose" &&
        /^(?:just|only) to$/i.test(edge.marker) && /^(?:use|uses)$/i.test(a.predicateLemma) &&
        amount(a) && /^(?:an?|one) /i.test(b.directObject)) {
      return opportunity("resources","explicitly restricted purpose with counted resources; completion unconfirmed",role(a,amount(a)),role(b,b.directObject));
    }
  },
  function alternativeSupport(a,b,edge) {
    if (asserted(a) && b?.execution === "omitted" && /^(?:instead of|rather than)$/i.test(edge.marker) &&
        /hang/i.test(b.predicateLemma) && /\b(?:chair|shower|floor|sofa)\b/i.test(loc(a))) {
      return opportunity("alternativeSupport","an explicit location instead of hanging the object",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function unattendedSignal(a,b,edge) {
    if (asserted(a) && asserted(b) && /^(?:playing|beeping|on)$/i.test(a.physicalState) &&
        lower(a.actorSurface) === lower(b.actorSurface) && /^(?:after|while)$/i.test(edge.marker) &&
        /going to bed|goes out|gets dressed/i.test(b.clauseSpan)) {
      return opportunity("persistentSignal","signal continues across named activity, audience unknown",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function triggeredRitual(a,b,edge) {
    if (asserted(a) && asserted(b) && edge.marker === "every time" && /^(?:a little bow|a bow)$/i.test(a.directObject)) {
      return opportunity("ceremony","an everyday trigger gets a ceremonial reaction",role(a,a.directObject),role(b,b.clauseSpan));
    }
  },
  function wetLoad(a,b,edge) {
    if (asserted(a) && asserted(b) && edge.marker === "and" && /\b(?:damp|wet)\b/i.test(b.physicalState) &&
        /^until /i.test(b.time) && /\b(?:drum|washer)\b/i.test(loc(b))) {
      return opportunity("waitingLaundry","laundry remains in equipment until an explicit time",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function requestedAmount(a,b,edge) {
    if (asserted(a) && b?.execution === "requested" && edge.marker === "although" &&
        /\bmilky\b/i.test(b.clauseSpan) && /^a drop of milk$/i.test(amount(a))) {
      return opportunity("orderMismatch","reported request contrasts with explicit minimal amount",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
  function asymmetricWait(a,b,edge) {
    if (asserted(a) && asserted(b) && edge.marker === "while" && /^by the door$/i.test(loc(a)) &&
        lower(a.actorSurface) !== lower(b.actorSurface) && b.duration && /choos/i.test(b.predicate)) {
      return opportunity("asymmetricWait","one actor at an exit while another spends an explicit duration choosing",role(a,a.clauseSpan),role(b,b.clauseSpan));
    }
  },
];

// Analogy tuples bind a source opposition to a creative-domain relation.
// Each mapping chooses a compatible mechanism and family, with a declared
// narrative strategy and a typed surface realization. The inventory is finite
// and every mapping across an opportunity is tried at most once.
const broadcast = "meta_public_broadcasting";
const admin = "meta_fictional_administration";
const culinary = "meta_culinary_minimalism";
const sound = "mech_scale_acoustic_distortion";
const parody = "mech_observational_parody";
const minimal = "mech_understatement_minimalism";
const personify = "mech_harmless_personification";
const anticlimax = "mech_timing_anticlimax";
const mapping = (mechanism, family, narrative, image, realize) => ({ mechanism,family,narrative,image,realize });
const images = {
  omission: [
    mapping(anticlimax,broadcast,"missed cue","finished preparation versus a missing cue",([a,b]) => `${cap(a)}. The one cue that missed rehearsal: “${b}”.`),
    mapping(minimal,admin,"handover","a prepared operation missing authorization",([a,b]) => `${cap(a)}. The shortest entry in the imaginary handover is also the missing one: “${b}”.`),
  ],
  capacity: [mapping(minimal,admin,"mock occupancy notice","a new application against full occupancy",([a,b]) =>
    `Imaginary occupancy notice: ${b}. New application: ${a}.`)],
  resources: [
    mapping(minimal,culinary,"scale comparison","an oversized kitchen support crew for one goal",([a,b]) => `${cap(b)} has quite a kitchen crew for a solo role: ${a}.`),
    mapping(parody,broadcast,"mock credits","many supporting credits for a small purpose",([a,b]) => `Imagine the credits for making ${b}: supporting cast, ${a}.`),
  ],
  classification: [
    mapping(minimal,admin,"mock adjudication","a definition asked to perform the disputed function",([a]) => `“${cap(a)}.” The definition is certainly getting a workout.`),
    mapping(minimal,admin,"mock index correction","an activity indexed under a disputed classification",([a]) => `Imaginary dictionary note: “${a}.” The definition might need another round.`),
  ],
  physicalEffect: [mapping(sound,broadcast,"faux instrument","an explicitly responding object supplies percussion",([a,b]) =>
    `${cap(a)} hard enough to make ${b}. The percussion section appears to be entirely off the board.`)],
  audibleReach: [mapping(sound,broadcast,"faux transmission","an acoustic signal reaches a named reception point",([a,b]) =>
    `${cap(a)}. Imaginary reception report: still audible ${b}.`)],
  search: [
    mapping( "mech_genre_noir_mystery",broadcast,"mock evidence","part of the searched set is already with the searcher",([a,b,c]) =>
      `The search for ${a} has an unusually close lead: ${b} is already ${c}.`),
    mapping(parody,broadcast,"mock clue","one part of the missing set reveals its own location",([a,b,c]) =>
      `Case file for ${a}: at least ${b} got as far as being ${c}.`),
  ],
  opposition: [mapping("mech_peace_summit",broadcast,"split-screen","outcomes point in opposite thermal directions",([a,b]) =>
    `A split-screen weather report: ${a} while ${b}. The forecasts have taken opposite sides.`)],
  overlap: [mapping(sound,broadcast,"parallel channels","two concurrent exchanges have different subjects",([a,b]) =>
    `Two channels on the imaginary switchboard: ${a}, while ${b}.`)],
  claim: [
    mapping(minimal,admin,"mock amendment","action acts as an exception to a reported statement",([a,b]) =>
      `“${cap(a)}.” The fine print: “${b}.”`),
    mapping(parody,broadcast,"news correction","the stated preference and action occupy headline and correction",([a,b]) =>
      `Imaginary headline: “${a}.” Update: ${b}.`),
  ],
  earlyExit: [mapping(anticlimax,broadcast,"viewing review","the viewing experience stops during an introductory stage",([a,b]) =>
    `A very short review of ${a}: “${b}.” Even the credits got a head start.`)],
  earlyReaction: [mapping(anticlimax,broadcast,"early audience cue","the reaction precedes the stated end of the performance",([a,b]) =>
    `${cap(a)} before ${b}. The laugh track is apparently on a slight lead.`)],
  extendedClose: [mapping(anticlimax,broadcast,"false ending","the closing signal comes well before the stated continuation ends",([a,b]) =>
    `${cap(a)}, and ${b}. The goodbye came with bonus footage.`)],
  spacing: [mapping(sound,broadcast,"cue schedule","closely spaced cues resemble a repeated opening",([a,b,c]) =>
    `${cap(a)}, ${b} ${c}. Even the opening cue gets an opening cue.`)],
  rerun: [
    mapping(parody,broadcast,"repeat billing","identical material gets a regular slot",([a,b]) => `On the imaginary schedule: ${a}, ${b}. No need to film a new episode.`),
    mapping(personify,broadcast,"faux renewal","repeated material appears to renew itself",([a,b]) => `${cap(a)}, ${b}. At this point the repeat button could introduce it from memory.`),
  ],
  empty: [mapping(minimal,admin,"mock inventory","external footprint contrasts with absence of contents",([a]) =>
    `Imaginary inventory: ${initial(a)}. The contents take up precisely none of the space.`)],
  cleanup: [mapping(personify,culinary,"understated proximity","items within reach of a resource appear at its doorstep",([a]) =>
    `${cap(a)}. The tap practically has dishes on its doorstep.`)],
  obstruction: [mapping(parody,broadcast,"faux route advisory","an item in a route would warrant a map symbol",([a]) =>
    `An imaginary route advisory for that doorway: ${initial(a)}. Look out for the footwear crossing.`)],
  packing: [
    mapping("mech_comic_escalation",broadcast,"runway preview","clothing choices resemble a collection against a short itinerary",([a,b]) =>
      `${cap(a)} ${b}? The imaginary fashion schedule has a whole collection on a very short tour.`),
    mapping(minimal,admin,"faux itinerary","luggage gets a longer program than the trip implies",([a,b]) =>
      `An imaginary itinerary ${b}: ${a}, with time for a wardrobe change between the wardrobe changes.`),
  ],
  remnant: [mapping(minimal,culinary,"scale comparison","storage allocation contrasts with a tiny remaining serving",([a,b]) =>
    `${cap(a)} goes back with ${b}: a full-sized address for a very small serving.`)],
  residue: [mapping(anticlimax,broadcast,"after shot","the result contrasts with a contemporaneous component state",([a,b]) =>
    `${cap(a)}, and ${b}. Even the before-and-after photo would need a split screen.`)],
  rehearsal: [mapping(parody,broadcast,"preview versus opening","multiple tastings are like previews before the planned serving",([a,b]) =>
    `${cap(a)} before ${b}. That’s a lot of previews for one opening.`)],
  alternativeSupport: [mapping(personify,broadcast,"stand-in fixture","a surface deputizes for a fixture",([a,b]) =>
    `${cap(a)}. An unlikely understudy for “${b}”.`)],
  persistentSignal: [mapping(anticlimax,broadcast,"outlasting the act","a signal continues across another activity",([a,b]) =>
    `${cap(a)} ${/^going to bed$/i.test(b) ? "after" : "while"} ${b}. Even the signal stayed for the encore.`)],
  ceremony: [mapping(parody,broadcast,"opening ceremony","a mundane arrival gets a ceremonial greeting",([a,b]) =>
    `${cap(b)} to ${a}. Even the opening ceremony gets a place at the table.`)],
  waitingLaundry: [mapping(anticlimax,broadcast,"intermission","laundry remains in the equipment during an explicit delay",([a,b]) =>
    `${cap(a)} and ${b}. The laundry appears to be staying for the credits.`)],
  orderMismatch: [mapping(minimal,culinary,"guest ingredient","a tiny portion plays a supporting role to its own order",([a,b]) =>
    `${cap(a)} although ${b}. The milk got a cameo in its own order.`)],
  asymmetricWait: [mapping(anticlimax,broadcast,"split-screen pacing","parallel activities have divergent pace",([a,b]) =>
    `Split screen: ${a}, while ${b}. One side has reached the exit. The other is still in wardrobe.`)],
};

function validatePlan(plan, graph, bound) {
  const { strategy, opposition, targets } = plan;
  const mechanism = mechanisms[strategy.mechanism];
  if (!mechanism?.sens.includes(bound.sensitivity) || !mechanism.fams.includes(strategy.family) || !metaphors[strategy.family]) return "resource compatibility";
  if (!opposition.expectation || !opposition.axis || !strategy.narrative || !strategy.image) return "incomplete creative structure";
  if (!targets.every(({id,value}) => graph.events.some((event) => event.id === id && safeRole(value,event.clauseSpan)))) return "unverified role wording";
  return undefined;
}

export function composeCbcg(graphInput, bound, extend = false, enabledOps = operations) {
  const rejected = [], planned = [], candidates = [];
  if (bound.outcomeType !== "playful_angles" || bound.diagnostic?.explicitNonOccurrence) return { candidates, rejected, planned, stop:"eligibility" };
  const graph = factualContract(graphInput);
  if (!graph) return { candidates, rejected, planned, stop:"invalid or missing factual contract" };
  const [a,b] = graph.events;
  const edge = graph.relations[0] ?? {};
  const opportunities = existing(graph,bound);
  if (extend) for (const operator of enabledOps) {
    const found = operator(a,b,edge);
    if (found) opportunities.push(found);
  }
  for (const opposition of opportunities) {
    for (const strategy of images[opposition.axis] ?? []) {
      const plan = { opposition, targets:opposition.roles, strategy, situation:graph.events.map(({id,execution}) => ({id,execution})) };
      const invalid = validatePlan(plan,graph,bound);
      if (invalid) { rejected.push({axis:opposition.axis,reason:invalid}); continue; }
      const values = plan.targets.map(({value}) => value);
      const text = strategy.realize(values);
      const meta = { axis:opposition.axis, expectation:opposition.expectation, mechanism:strategy.mechanism,
        family:strategy.family, narrative:strategy.narrative, image:strategy.image, situation:plan.situation, targets:plan.targets };
      planned.push({ ...meta, text });
      if (!values.every((value) => contains(text,value))) {
        rejected.push({...meta,text,reason:"lost a source role"}); continue;
      }
      // The existing checks are applied to one populated record via the
      // prior experiment's checked diagnostic hook. No dummy perspectives.
      const guard = validateReframeQuality({ playful:text },bound,true);
      if (!guard.isValid || !validateCandidateIntegrity({ playful:text },bound,true)) {
        rejected.push({...meta,text,reason:"existing candidate guard",issues:guard.issues}); continue;
      }
      candidates.push({...meta,text});
    }
  }
  // Most operators have one distinctive angle and a fallback realization.
  // Different surface frames for one opposition are not counted as diversity.
  const selected = [];
  for (const candidate of candidates.sort((left,right) => right.targets.length - left.targets.length)) {
    if (selected.some(({axis}) => axis === candidate.axis)) continue;
    selected.push(candidate);
    if (selected.length === 3) break;
  }
  return { candidates:selected, rejected, planned, stop:selected.length ? undefined : opportunities.length ? "all plans rejected" : "no creative contrast" };
}
