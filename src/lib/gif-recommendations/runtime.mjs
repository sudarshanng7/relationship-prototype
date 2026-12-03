import { runRawInput } from './raw-intelligence.mjs';
import { buildGifSearchPlan, selectRecommendedGifs } from './gif-recommendation-plan.mjs';

const words = text => String(text).toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? [];
const key = text => words(text).join(' ');
const articles = /^(?:a|an|the)$/;
const lead = /^(?:my|partner|their|they|he|she|i|we|our)$/;

function scopePreservingDirect(expression, level1) {
  const full = words(expression).filter(word => !articles.test(word));
  while (lead.test(full[0])) full.shift();
  const candidate = level1[0]?.query;
  if (!candidate || full.length < 2 || full.length > 19) return [];
  // The direct fallback can remove articles and its leading subject. Keep
  // everything else, including reported speech, negation, and modality.
  return words(candidate).join(' ') === full.join(' ') ? [candidate] : [];
}

export function getGifRecommendationQueries(expression, safety) {
  const input = expression.trim();
  if (!safety.eligible || !input || input.length > 500) return [];
  const raw = runRawInput(input, safety);
  const plan = buildGifSearchPlan(input, raw);
  if (!plan.queries.length) return scopePreservingDirect(input, raw.level1);

  const [first, ...others] = plan.queries;
  const alternate = others.find(item => item.origin === 'existing_alternate_extraction');
  return [first, ...(alternate ? [alternate] : []), ...others.filter(item => item !== alternate)]
    .map(item => item.query);
}

export function searchGifRecommendations(queries, eligible, search) {
  if (!eligible) return selectRecommendedGifs([], { eligible });

  const pools = [];
  let selection = selectRecommendedGifs(pools, { eligible });
  const queued = [...new Map(queries.filter(query => key(query)).map(query => [key(query), query])).values()].slice(0, 5);
  for (const [index, query] of queued.entries()) {
    pools.push(search(query));
    selection = selectRecommendedGifs(pools, { eligible });
    if (index >= 1 && selection.status === 'complete') break;
  }
  return selection;
}
