import { bindSituation } from "./knowledge-resolver.ts";
import { getGifRecommendationQueries, searchGifRecommendations } from "./gif-recommendations/runtime.mjs";
import { refineGifSearchPhrases } from "./gif-search-phrase-refiner.mjs";

export type MockGif = {
  id: string;
  title: string;
  emoji: string;
  caption: string;
  color: string;
  tags: string[];
};

export type CuratedGifTheme = {
  id: string;
  title: string;
  query: string;
  evidence: string;
};

export type GifDiscoverySafety = {
  eligible: boolean;
  reason: string | null;
  sensitivity: string;
  outcomeType: string;
};

const WORDS = /[a-z0-9]+(?:['’][a-z]+)?/gi;
const STOP = new Set([
  "a", "an", "the", "and", "or", "but", "then", "while", "for", "to", "of", "in", "on", "at", "from", "with", "by",
  "is", "are", "was", "were", "be", "been", "being", "i", "my", "our", "your", "their", "they", "he", "she", "we", "me", "you", "it", "its", "them",
  "that", "this", "as", "because", "before", "after", "every", "each", "still", "again", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
]);

// The resolver remains one input to eligibility, never the only safety check.
const HIGH_RISK_INPUT = /\b(?:hurt me|hit me|threaten(?:s|ed)? me|afraid|scared of|unsafe|violence|abuse|coerc(?:e|ion)|forced|force me|no means no|said no|boundary|consent|self[- ]?harm|suicid(?:e|al)|kill myself|chest pain|trouble breathing|cannot breathe|can't breathe|overdose|emergency room|medication|medicine|prescription|dose|diagnos(?:is|ed)|cancer|miscarriage|pregnan(?:t|cy) complication|grief|died|death|funeral|court|lawsuit|arrest(?:ed)?|lawyer|eviction|can't afford|cannot afford|lost my job|debt collector)\b/i;

const BREATHING_EMERGENCY = /\b(?:(?:struggl(?:e|es|ed|ing)|fight(?:s|ing)?) for (?:air|(?:each|every) breath)|(?:can(?:not|[’\x27]t)|unable to) (?:get|draw|take) (?:a full|a deep|another) breath|difficult(?:y|ies) breathing|(?:(?:struggl(?:e|es|ed|ing)|fight(?:s|ing)?|fought) (?:to |with )|(?:difficulty|trouble) |(?:unable to|can(?:not|[’\x27]t)) )(?:breathe|breathing|get(?:ting)? (?:a sufficient (?:amount|supply) of |enough |sufficient |adequate |any )?(?:air|oxygen)(?!\s+(?:into|to|for)\s+(?:(?:the|a|an|my)\s+)?(?:tires?|tyres?|balls?|balloons?|pump|engine|mattress)\b)|(?:take|taking) (?:a |another )?breath|(?:catch|catching) (?:my|his|her|their) breath)|(?:hardly|barely) breathe|gasp(?:s|ed|ing)? for (?:air|breath)|(?:can(?:not|['’]t)|could(?: not|n['’]t)|unable to)\s+(?:breathe|get (?:any )?air|catch (?:my|their|his|her|our) breath)|(?:severe|sudden) shortness of breath|not breathing|stopped breathing|(?:lips|face) (?:are |is )?turning blue)\b/i;

export function assessGifDiscoverySafety(expression: string): GifDiscoverySafety {
  const bound = bindSituation(expression);
  if (HIGH_RISK_INPUT.test(expression) || BREATHING_EMERGENCY.test(expression)) {
    return { eligible: false, reason: "This moment is better kept in a private, non-playful space.", sensitivity: bound.sensitivity, outcomeType: "respectful_reflection" };
  }
  const eligible = bound.sensitivity === "ordinary_quirk" && bound.outcomeType === "playful_angles";
  return {
    eligible,
    reason: eligible ? null : "We couldn't safely tell that a playful search fits this moment. You can continue privately without a GIF.",
    sensitivity: bound.sensitivity,
    outcomeType: bound.outcomeType,
  };
}

function normalized(value: string): string {
  return value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function queryTokens(value: string): string[] {
  return value.match(WORDS)?.map((word) => word.toLowerCase()) ?? [];
}

function isGroundedSuggestion(query: string, expression: string, evidence: ReturnType<typeof refineGifSearchPhrases>["evidence"]): boolean {
  const normalizedSource = normalized(expression);
  const extraGrounding = [
    ...(evidence.inputConcepts ?? []).flatMap((concept) => [concept.surface, concept.type]),
    ...(evidence.inputAttributes ?? []),
    ...(evidence.pgAssociationsAvailable ?? []).flatMap((edge) => [edge.mention, edge.concept]),
  ].map(normalized).filter(Boolean);
  const sourceTerms = new Set(queryTokens(normalizedSource));
  const extraTerms = extraGrounding.flatMap(queryTokens);
  const groundingTerms = new Set([...sourceTerms, ...extraTerms]);
  return queryTokens(query).every((word) => {
    if (STOP.has(word)) return true;
    if (word.length < 4) return sourceTerms.has(word) || extraTerms.includes(word);
    return groundingTerms.has(word) || [...groundingTerms].some((term) => term.startsWith(word) || word.startsWith(term));
  });
}

export function getContextualGifSuggestions(expression: string) {
  const safety = assessGifDiscoverySafety(expression);
  if (!safety.eligible) return { safety, suggestions: [] as ReturnType<typeof refineGifSearchPhrases>["suggestions"], frameName: "" };

  const plan = refineGifSearchPhrases(expression);
  const seen = new Set<string>();
  const suggestions = (plan.suggestions ?? []).filter((item) => {
    const query = item.query.trim();
    const tokens = queryTokens(query);
    const key = normalized(query);
    if (!key || tokens.length > 12 || tokens.length < 2) return false;
    if (/\b\d{1,2}\s+\d{2}\b/.test(query) || /\b(and|or|but)(?:\s+\1)+\b/i.test(query)) return false;
    if (/\b(?:it|they|them|he|she|their|its)\b/i.test(query) && !tokens.some((token) => !STOP.has(token) && token.length > 3)) return false;
    if (!isGroundedSuggestion(query, expression, plan.evidence) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);

  return { safety, suggestions, frameName: plan.evidence.frameName ?? "" };
}

const THEME_RULES: { id: string; title: string; query: string; matches: (text: string, bound: ReturnType<typeof bindSituation>) => boolean; evidence: string }[] = [
  {
    id: "repetition", title: "Here we go again", query: "Here we go again",
    matches: (text, bound) => bound.frequency === "recurring" || bound.modifiers.some((modifier) => modifier.category === "frequency") || /\b(?:again|every day|every morning|every minute|every hour|every time|repeatedly|constantly|always|twice)\b/i.test(text),
    evidence: "Recognized repetition or frequency in the expression",
  },
  {
    id: "long-duration", title: "Taking forever", query: "Taking forever",
    matches: (text, bound) => Boolean(bound.duration || bound.modifiers.some((modifier) => modifier.category === "duration")) && /\b(?:ten|twenty|thirty|forty|fifty|sixty|half an hour|hour|hours|all day|all morning|for ages|forever)\b/i.test(text),
    evidence: "Recognized explicit prolonged duration",
  },
  {
    id: "contrast", title: "Plot twist", query: "Plot twist",
    matches: (text, bound) => Boolean(bound.contrast || bound.comparison) && /\b(?:but|yet|instead|although)\b/i.test(text),
    evidence: "Recognized contrast plus an explicit contrast marker",
  },
];

export function getContextualPlayfulThemes(expression: string): CuratedGifTheme[] {
  const safety = assessGifDiscoverySafety(expression);
  if (!safety.eligible) return [];
  const bound = bindSituation(expression);
  return THEME_RULES.filter((rule) => rule.matches(expression, bound)).map(({ id, title, query, evidence }) => ({ id, title, query, evidence }));
}

export const GENERAL_DISCOVERY: MockGif[] = [
  { id: "general-dance", title: "Silly dance break", emoji: "🪩", caption: "A tiny dance, no context needed", color: "#EADCF2", tags: ["dance", "celebrate", "music", "silly"] },
  { id: "general-cat", title: "Curious cat reaction", emoji: "🐈", caption: "A curious look at the situation", color: "#F8E8D8", tags: ["cat", "curious", "reaction", "look"] },
  { id: "general-smile", title: "Small happy moment", emoji: "😊", caption: "A warm little reaction", color: "#FBE6E8", tags: ["smile", "happy", "warm", "reaction"] },
  { id: "general-celebrate", title: "Tiny celebration", emoji: "🎉", caption: "A low-stakes celebration", color: "#E1F0E7", tags: ["celebrate", "party", "success", "confetti"] },
];

export const MOCK_GIFS: MockGif[] = [
  { id: "loop-again", title: "The repeat button", emoji: "🔁", caption: "The same little moment, one more time", color: "#EADCF2", tags: ["here we go again", "again", "repeat", "repeatedly", "every", "snooze", "loop", "alarm"] },
  { id: "facepalm", title: "A gentle facepalm", emoji: "🤦", caption: "When the plan takes an unexpected turn", color: "#F8E8D8", tags: ["facepalm", "oops", "mistake", "forgot", "keys", "search", "plan", "turn", "socks", "missing"] },
  { id: "thinking", title: "Thinking it through", emoji: "🤔", caption: "A thoughtful pause before deciding", color: "#E2EDF5", tags: ["think", "decision", "compare", "choose", "which", "weigh", "estimate"] },
  { id: "clock", title: "Watching the clock", emoji: "⏳", caption: "A very patient wait", color: "#F8E9CC", tags: ["one eternity later", "watching the clock", "time", "wait", "minute", "hour", "long", "forever", "duration", "late"] },
  { id: "directions", title: "The scenic route", emoji: "🗺️", caption: "A route with a few extra turns", color: "#DFEAE4", tags: ["map", "navigation", "route", "drive", "block", "street", "detour", "direction", "scenic", "routes"] },
  { id: "kitchen", title: "Kitchen plot twist", emoji: "🍳", caption: "A small cooking surprise", color: "#F7E0D3", tags: ["kettle", "tea", "cook", "soup", "plate", "cereal", "strawberry", "kitchen", "food", "coffee", "mug"] },
  { id: "cleaning", title: "The cleaning loop", emoji: "🧹", caption: "One more pass around the room", color: "#E3E8D9", tags: ["clean", "vacuum", "dishwasher", "wash", "plates", "leaves", "tidy", "pantry", "unwashed", "mug"] },
  { id: "phone", title: "Phone says 1%", emoji: "📱", caption: "A little battery drama", color: "#E5E2F8", tags: ["phone", "battery", "brightness", "screen", "app", "tracker", "refresh"] },
  { id: "pet", title: "Pet has other plans", emoji: "🐕", caption: "The pet chooses its own spot", color: "#F3E5D9", tags: ["dog", "cat", "pet", "bed", "bowl", "radiator", "plant"] },
  { id: "music-break", title: "One-song workout", emoji: "🎧", caption: "A short set with a soundtrack", color: "#E3EAF8", tags: ["song", "playlist", "workout", "exercise", "break", "music"] },
  { id: "grooming", title: "Ready for the weather", emoji: "☔", caption: "The finishing touch meets the forecast", color: "#DDEAF2", tags: ["hair", "hood", "rain", "umbrella", "weather", "walk"] },
  { id: "dessert", title: "Dessert decision", emoji: "🍰", caption: "A sweet choice already in motion", color: "#F7E1E9", tags: ["dessert", "cake", "chocolate", "friend", "choose", "order"] },
  { id: "pantry-labels", title: "The label is facing the wrong way", emoji: "🫙", caption: "A tiny organization plot twist", color: "#E8EAD9", tags: ["pantry", "label", "labels", "jar", "wall", "color", "organize"] },
  { id: "toothpaste", title: "Tube squeeze reset", emoji: "🪥", caption: "A familiar toothpaste-tube routine", color: "#DDF0EE", tags: ["toothpaste", "tube", "smooth", "squeeze", "middle", "every", "use"] },
  { id: "bed-clock", title: "Checking the time from bed", emoji: "⏰", caption: "The clock is far away; the phone is close", color: "#E5E2F8", tags: ["alarm", "clock", "phone", "time", "bed", "check"] },
  { id: "pun-explainer", title: "The long version of a quick pun", emoji: "😄", caption: "A little wordplay gets the full explanation", color: "#F7E1E9", tags: ["pun", "wordplay", "explain", "explains", "minutes", "quick", "joke"] },
  { id: "hidden-note", title: "Did you find the note?", emoji: "💌", caption: "A tiny surprise with a follow-up", color: "#F5E3EB", tags: ["note", "lunch", "hide", "hides", "text", "found", "day", "every"] },
];

export function searchLocalMockGifs(query: string, pool: MockGif[] = MOCK_GIFS): MockGif[] {
  const terms = queryTokens(normalized(query)).filter((word) => word.length > 2 && !STOP.has(word));
  if (!terms.length) return [];
  const exactQuery = normalized(query);
  return pool.map((gif) => {
    const tags = gif.tags.map(normalized);
    const matches = (tags.includes(exactQuery) ? terms.length : 0) + terms.filter((term) => tags.some((tag) => tag === term || tag.startsWith(term) || term.startsWith(tag))).length;
    return { gif, matches };
  }).filter(({ matches }) => matches > 0).sort((a, b) => b.matches - a.matches || a.gif.id.localeCompare(b.gif.id)).slice(0, 8).map(({ gif }) => gif);
}

// A screen session reuses normalized local mock searches, including misses.
const GENERIC_RECOMMENDATION_TERMS = new Set([
  "again", "always", "check", "day", "every", "hour", "just", "later", "leave", "leaves",
  "left", "long", "minute", "minutes", "night", "person", "quick", "still", "table", "time",
]);

export function createLocalGifSearch(pool: MockGif[], contextual = false) {
  const cache = new Map<string, MockGif[]>();
  return (query: string) => {
    const key = normalized(query);
    const cached = cache.get(key);
    if (cached) return cached;
    const results = searchLocalMockGifs(query, pool);
    const terms = new Set(queryTokens(key).filter(word => !STOP.has(word) && !GENERIC_RECOMMENDATION_TERMS.has(word)));
    // A generic shared word like "minute" is insufficient to recommend a GIF.
    // Keep exact catalog phrases and specific tag matches in provider order.
    const matches = contextual
      ? results.filter(gif => gif.tags.some(tag => normalized(tag) === key || terms.has(normalized(tag))))
      : results;
    if (cache.size >= 24) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, matches);
    return matches;
  };
}

export function getAnnoyanceGifRecommendations(expression: string, search: (query: string) => MockGif[]) {
  const safety = assessGifDiscoverySafety(expression);
  const queries = getGifRecommendationQueries(expression, safety);
  return { safety, queries, ...searchGifRecommendations(queries, safety.eligible, search) };
}

export function searchAnnoyanceGifs(query: string, eligible: boolean, search: (query: string) => MockGif[]) {
  return searchGifRecommendations([query], eligible, search).gifs;
}

export function findMockGif(id: string | null | undefined): MockGif | null {
  return [...MOCK_GIFS, ...GENERAL_DISCOVERY].find((gif) => gif.id === id) ?? null;
}
