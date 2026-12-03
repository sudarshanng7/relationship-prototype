import { bindSituation } from './knowledge-resolver.ts';
import { parseToCanonicalSemantics } from './semantic-parser.ts';
import { planGifSearch } from './gif-search-planner-core.mjs';

const PROTECTED = new Set(['boundary_concern', 'serious_unsafe']);
const WORDS = /[a-z0-9]+(?:['’][a-z]+)?/gi;
const ATTR = /\b(?:every|each|all|both|one|two|three|four|five|six|seven|eight|nine|ten|half an?|a few|several|many|twice|thrice|once|again|repeatedly|always|never|not|no|without|before|after|until|then|while|for\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|half an?)\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?)|at\s+(?:\d{1,2}(?::\d\d)?|noon|midnight)|in the (?:morning|afternoon|evening|night))\b/gi;
const SEGMENT = /\s*(,|;|\b(?:then|but|yet|while|and then|so)\b)\s*/ig;

const norm = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const tokens = value => String(value || '').match(WORDS) || [];
const clean = value => String(value || '').trim()
  .replace(/^(?:(?:my|our|their|your) partner|they|he|she|i|we|my partner and i)\s+/i, '')
  .replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();

function sourceSegments(text) {
  const out = [];
  let start = 0;
  for (const match of text.matchAll(SEGMENT)) {
    const position = match.index ?? 0;
    const phrase = clean(text.slice(start, position));
    if (phrase) out.push({ phrase, connector: (match[1] || '').toLowerCase(), form: 'clause' });
    start = position + match[0].length;
  }
  const tail = clean(text.slice(start));
  if (tail) out.push({ phrase: tail, connector: '', form: 'clause' });
  return out;
}

function uniqueCandidates(text, parsed, base) {
  const segments = sourceSegments(text);
  const candidates = [];
  for (const suggestion of base.suggestions || []) {
    candidates.push({ phrase: clean(suggestion.query), form: suggestion.kind || 'baseline', origin: 'existing planner', relation: null });
  }
  for (const segment of segments) candidates.push({ ...segment, origin: 'source clause', relation: segment.connector || null });
  for (let i = 1; i < segments.length; i++) {
    const left = segments[i - 1], right = segments[i];
    const connective = left.connector && !/^[,;]$/.test(left.connector) ? left.connector : 'and';
    const phrase = clean(left.phrase + ' ' + connective + ' ' + right.phrase);
    candidates.push({ phrase, form: 'paired', origin: 'source event pair', relation: connective });
  }
  const source = clean(text);
  if (source) candidates.push({ phrase: source, form: 'whole', origin: 'source expression', relation: null });

  for (const event of parsed.events || []) {
    const span = clean(event.clauseSpan);
    if (span && norm(text).includes(norm(span))) {
      candidates.push({ phrase: span, form: 'event', origin: 'PG event span', relation: null, eventId: event.id || null });
    }
  }
  const seen = new Set();
  return candidates.filter(candidate => {
    const key = norm(candidate.phrase);
    if (!key || seen.has(key) || tokens(key).length > 18) return false;
    seen.add(key);
    return true;
  });
}

function scoreCandidate(candidate, context) {
  const phrase = norm(candidate.phrase);
  const coveredEvents = context.events.filter(event => {
    const span = norm(event.clauseSpan);
    const pred = norm(event.predicate);
    return (span && (phrase.includes(span) || span.includes(phrase))) ||
      (pred && phrase.split(' ').some(word => word === pred || word.startsWith(pred)));
  }).length;
  const attributeCoverage = context.attributes.filter(attribute => phrase.includes(norm(attribute))).length;
  const conceptCoverage = context.concepts.filter(surface => {
    const term = norm(surface);
    return term && phrase.includes(term);
  }).length;
  const paired = candidate.form === 'paired' || candidate.form === 'behavioral' ||
    (coveredEvents > 1 && candidate.form !== 'event');
  const hasPronoun = /\b(?:it|they|them|their|one|this|that)\b/.test(phrase);
  const queryTokens = tokens(candidate.phrase).length;
  let score = coveredEvents * 4 + attributeCoverage * 3 + Math.min(conceptCoverage, 4);
  if (paired && context.hasExplicitRelation) score += 4;
  if (candidate.form === 'related') score += 1;
  if (hasPronoun && !context.hasAntecedentInPhrase(candidate.phrase)) score -= 2;
  if (queryTokens < 3) score -= 2;
  if (queryTokens > 14) score -= (queryTokens - 14) * 0.75;
  if (candidate.form === 'whole') score -= 1;
  return { score, coveredEvents, attributeCoverage, conceptCoverage, paired, queryTokens };
}

function lexicalAttributes(text, bound) {
  const values = [...String(text).matchAll(ATTR)].map(match => match[0].toLowerCase().replace(/\s+/g, ' ').trim());
  for (const field of ['quantity', 'frequency', 'duration', 'intensity']) {
    const value = bound[field];
    if (typeof value === 'string' && value.trim()) values.push(value.trim().toLowerCase());
  }
  return [...new Set(values)].filter(value => value.length > 1);
}

function jaccard(a, b) {
  const left = new Set(tokens(norm(a))), right = new Set(tokens(norm(b)));
  const union = new Set([...left, ...right]);
  return union.size ? [...left].filter(word => right.has(word)).length / union.size : 0;
}

export function planLightweightGifSearch(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 500) throw new Error('Enter an expression up to 500 characters.');
  const text = input.trim();
  const bound = bindSituation(text);
  if (PROTECTED.has(bound.sensitivity) || bound.outcomeType === 'respectful_reflection') {
    return { protected: true, suggestions: [], selectedSuggestion: null, evidence: { sensitivity: bound.sensitivity, outcomeType: bound.outcomeType, plannerInvoked: false } };
  }
  const parsed = parseToCanonicalSemantics(text, new Set(), bound);
  const base = planGifSearch(text);
  const events = (parsed.events || []).filter(event => event.clauseSpan).map(event => ({
    id: event.id || null, predicate: event.predicate || '', clauseSpan: event.clauseSpan,
    execution: event.execution || null, negation: Boolean(event.negation),
  }));
  const concepts = (bound.allConcepts || []).map(concept => concept.surfaceText).filter(Boolean);
  const attributes = lexicalAttributes(text, bound);
  const hasExplicitRelation = (parsed.relations || []).some(relation => relation.marker || relation.type) ||
    sourceSegments(text).length > 1;
  const context = {
    events, concepts, attributes, hasExplicitRelation,
    hasAntecedentInPhrase: phrase => {
      const p = norm(phrase);
      return concepts.some(surface => p.includes(norm(surface))) || events.some(event => p.includes(norm(event.clauseSpan)));
    },
  };
  const candidates = uniqueCandidates(text, parsed, base)
    .map(candidate => ({ ...candidate, ...scoreCandidate(candidate, context) }))
    .sort((a, b) => b.score - a.score || a.queryTokens - b.queryTokens || a.phrase.localeCompare(b.phrase));

  const selected = [];
  for (const candidate of candidates) {
    if (selected.some(item => jaccard(item.phrase, candidate.phrase) >= 0.82)) continue;
    selected.push(candidate);
    if (selected.length === 3) break;
  }
  const suggestions = selected.map((candidate, index) => ({
    kind: candidate.form === 'paired' || candidate.paired ? 'behavioral' :
      candidate.form === 'related' ? 'related' : 'direct',
    query: candidate.phrase,
    ranking: index + 1,
    score: candidate.score,
    evidence: {
      origin: candidate.origin,
      relation: candidate.relation,
      coveredEvents: candidate.coveredEvents,
      knownEventCount: events.length,
      preservedAttributes: attributes.filter(attribute => norm(candidate.phrase).includes(norm(attribute))),
      conceptSurfaces: concepts.filter(surface => norm(candidate.phrase).includes(norm(surface))),
      parseEventSpans: events.map(event => event.clauseSpan),
    },
  }));
  return {
    protected: false,
    originalExpression: text,
    suggestions,
    selectedSuggestion: suggestions[0] || null,
    evidence: {
      sensitivity: bound.sensitivity,
      outcomeType: bound.outcomeType,
      frameHint: { id: bound.frameId, name: bound.frameName, usedAsQueryText: false },
      eventCount: events.length,
      eventRelations: parsed.relations || [],
      modifiers: attributes,
      graphAssociationsAvailable: base.evidence?.knowledgeAssociations || [],
      lexicalAmbiguity: (bound.allConcepts || []).filter(concept =>
        concept.evidenceSource !== 'explicit_lexical' || concept.confidence < 0.8
      ).map(concept => ({ surface: concept.surfaceText, canonical: concept.canonicalName, confidence: concept.confidence })),
      candidateTrace: candidates.map(({ phrase, origin, score, coveredEvents, attributeCoverage, conceptCoverage }) =>
        ({ phrase, origin, score, coveredEvents, attributeCoverage, conceptCoverage })),
    },
  };
}
