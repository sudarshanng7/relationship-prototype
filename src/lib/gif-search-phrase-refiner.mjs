import { bindSituation } from './knowledge-resolver.ts';
import { planLightweightGifSearch } from './lightweight-gif-planner.mjs';

const TOKEN = /[a-z0-9]+(?:['’][a-z]+)?/gi;
const PROTECTED = new Set(['boundary_concern', 'serious_unsafe']);
const STOP = new Set([
  'a','an','the','i','my','our','your','their','they','he','she','we','me','you','them','it','its',
  'is','are','was','were','be','been','being','do','does','did','have','has','had','will','would',
  'can','could','should','to','of','as','than','that','which','who','what','when','because',
  'just','really','there','here','whether'
]);
const KEEP = new Set(['not','never','no','without','before','after','until','then','while','again','twice','once','still','only','more','less','early','late','quick','quickly']);
const norm = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const words = value => String(value || '').match(TOKEN) || [];
const clean = value => String(value || '').trim()
  .replace(/^(?:(?:my|our|their|your) partner|they|he|she|i|we|my partner and i)\s+/i, '')
  .replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();

function literalAttributes(text) {
  const found = [];
  const patterns = [
    /\b\d+(?::\d\d)?\b/gi,
    /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|forty|half)\b/gi,
    /\b(?:seconds?|minutes?|hours?|days?|weeks?|months?|times?|mornings?|nights?|noon|midnight)\b/gi,
    /\b(?:every|each|twice|once|again|repeatedly|never|not|no|without|before|after|until|then|while|still|early|late|quick)\b/gi,
  ];
  for (const pattern of patterns) for (const match of String(text).matchAll(pattern)) found.push(match[0].toLowerCase());
  return [...new Set(found)];
}

function compress(phrase, limit, preservePronouns = false) {
  const input = words(clean(phrase)).map(word => word.toLowerCase());
  const resolvedPronouns = new Set(['it','its','they','them','their','he','she','we','you','me']);
  const output = input.filter(word => !STOP.has(word) || KEEP.has(word) || (preservePronouns && resolvedPronouns.has(word)));
  while (output.length && /^(?:and|or|but|then|while|for|to|of|by|with|on|in|at|from|into|because)$/.test(output.at(-1))) output.pop();
  while (output.length && /^(?:and|or|but|then|while)$/.test(output[0])) output.shift();
  const collapsed = output.filter((word, index) => !(word === output[index - 1] && /^(?:and|or|but|then|while)$/.test(word)));
  if (collapsed.length <= limit) return collapsed.join(' ');
  const attributes = new Set(literalAttributes(phrase));
  const content = collapsed.map((word, position) => ({
    word, position,
    priority: (attributes.has(word) ? 4 : 0) + (KEEP.has(word) ? 3 : 0) + (word.length > 3 ? 1 : 0),
  }));
  const keep = new Set(content.slice().sort((a,b) => b.priority - a.priority || a.position - b.position).slice(0, limit).map(item => item.position));
  return content.filter(item => keep.has(item.position)).map(item => item.word).join(' ');
}

function sourceClauses(text) {
  const clauses = [];
  const boundary = /(?:,\s*|\s+)(then|but|while|yet)\s+|,\s*(?:and|or)\s+/ig;
  let start = 0;
  for (const match of text.matchAll(boundary)) {
    const at = match.index ?? 0;
    const left = clean(text.slice(start, at));
    if (left) clauses.push({ text: left, relationAfter: (match[1] || 'and').toLowerCase() });
    start = at + match[0].length;
  }
  const tail = clean(text.slice(start));
  if (tail) clauses.push({ text: tail, relationAfter: '' });
  return clauses;
}

function groundedFramePhrase(bound, text) {
  const labelTerms = words(bound.frameName || '').map(word => word.toLowerCase())
    .filter(word => word.length > 3 && !STOP.has(word));
  const source = new Set(words(text).map(word => word.toLowerCase()));
  const supported = [...new Set(labelTerms.filter(term => source.has(term)))];
  if (supported.length < 2) return null;
  return { phrase: supported.slice(0, 5).join(' '), kind: 'abstraction', origin: 'lexically supported PG frame terms' };
}

function graphPhrase(contextual, text) {
  for (const association of contextual.evidence?.graphAssociationsAvailable || []) {
    const mention = String(association.mention || '');
    const target = String(association.concept || '');
    if (!mention || !target || !norm(text).includes(norm(mention))) continue;
    return {
      phrase: [...new Set([...words(mention), ...words(target)].map(word => word.toLowerCase()))].slice(0, 5).join(' '),
      kind: 'related', origin: 'existing PG indexed association', relation: association.relation,
    };
  }
  return null;
}

function similarity(a, b) {
  const left = new Set(words(norm(a))), right = new Set(words(norm(b)));
  const union = new Set([...left, ...right]);
  return union.size ? [...left].filter(word => right.has(word)).length / union.size : 0;
}

function score(phrase, bound, attributes, type) {
  const p = norm(phrase);
  const conceptHits = (bound.allConcepts || []).filter(concept => {
    const surface = norm(concept.surfaceText);
    return surface && p.includes(surface);
  }).length;
  const attributeHits = attributes.filter(attribute => p.includes(norm(attribute))).length;
  const action = norm(bound.boundRoles?.action?.surfaceText || bound.action || '');
  const actionHit = action && p.includes(action) ? 3 : 0;
  return conceptHits * 2 + attributeHits * 3 + actionHit + (type === 'behavioral' ? 3 : 0) +
    Math.min(words(phrase).length, 5) - (words(phrase).length < 2 ? 3 : 0);
}

export function refineGifSearchPhrases(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 500) throw new Error('Enter an expression up to 500 characters.');
  const text = input.trim();
  const bound = bindSituation(text);
  if (PROTECTED.has(bound.sensitivity) || bound.outcomeType === 'respectful_reflection') {
    return { protected: true, suggestions: [], selectedSuggestion: null, evidence: { sensitivity: bound.sensitivity, outcomeType: bound.outcomeType, refinementInvoked: false } };
  }
  const contextual = planLightweightGifSearch(text);
  if (contextual.protected) return { ...contextual, evidence: { ...contextual.evidence, refinementInvoked: false } };
  const clauses = sourceClauses(text);
  const attributes = literalAttributes(text);
  const candidates = [];

  // Direct directions come from the original clause surfaces; only function
  // words and actor framing are removed, so no event is invented.
  const directSource = clauses[0]?.text || text;
  const directPhrase = compress(directSource, clauses.length > 1 ? 7 : 12);
  if (directPhrase) candidates.push({ phrase: directPhrase, kind: 'direct', origin: 'compressed source clause', score: score(directPhrase, bound, attributes, 'direct') });
  // Keep one relation-bearing phrase when the source itself expresses a
  // multi-clause situation. This is query compression, not a new parse.
  const explicitRelation = clauses.length > 1 || /\b(?:then|but|while|after|until|because|so|yet)\b/i.test(text) ||
    /\bbefore\s+(?:[a-z]+ing|(?:i|we|they|he|she)\s+[a-z]+)/i.test(text);
  if (explicitRelation) {
    const phrase = compress(text, 13, true);
    if (phrase) candidates.push({ phrase, kind: 'behavioral', origin: 'compressed original expression', score: score(phrase, bound, attributes, 'behavioral') });
  }
  for (const candidate of contextual.suggestions || []) {
    const relational = /\b(?:then|but|while|before|after|until|yet)\b/i.test(candidate.query);
    const kind = relational ? 'behavioral' : 'direct';
    const phrase = compress(candidate.query, relational ? 13 : 7, relational);
    if (phrase) candidates.push({
      phrase, kind, origin: 'refined existing planner candidate',
      score: score(phrase, bound, attributes, kind) + 1,
    });
  }
  const frame = groundedFramePhrase(bound, text);
  if (frame) candidates.push({ ...frame, score: score(frame.phrase, bound, attributes, 'abstraction') });
  const related = graphPhrase(contextual, text);
  if (related) candidates.push({ ...related, score: score(related.phrase, bound, attributes, 'related') });

  const orderedTypes = ['direct', 'behavioral', 'abstraction', 'related'];
  const selected = [];
  for (const type of orderedTypes) {
    const candidate = candidates.filter(item => item.kind === type)
      .sort((a,b) => b.score - a.score || words(a.phrase).length - words(b.phrase).length || a.phrase.localeCompare(b.phrase))
      .find(item => !selected.some(current => similarity(current.phrase, item.phrase) >= 0.78));
    if (candidate) selected.push(candidate);
  }
  const suggestions = selected.slice(0, 3).map((candidate, index) => ({
    kind: candidate.kind, query: candidate.phrase, ranking: index + 1,
    evidence: { origin: candidate.origin, relation: candidate.relation || null, wordCount: words(candidate.phrase).length },
  }));
  return {
    protected: false,
    originalExpression: text,
    selectedSuggestion: suggestions[0] || null,
    suggestions,
    evidence: {
      sensitivity: bound.sensitivity,
      outcomeType: bound.outcomeType,
      frameId: bound.frameId,
      frameName: bound.frameName,
      frameAbstractionUsed: Boolean(frame),
      pgAssociationsAvailable: contextual.evidence.graphAssociationsAvailable || [],
      pgAssociationCandidateUsed: Boolean(related),
      inputConcepts: (bound.allConcepts || []).map(concept => ({ surface: concept.surfaceText, role: concept.role, type: concept.conceptType })),
      inputAttributes: attributes,
      sourceClauses: clauses,
    },
  };
}
