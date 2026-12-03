// Final, provider-independent search/selection layer. No runtime model or inference.
const tokenize = s => String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? [];
const set = s => new Set(s.split(' '));
const articles = set('a an the');
const personal = set('he she i we they you my your his her our their its');
const connectors = set('and or but so while before after when whenever although though because since unless if instead rather than then');
const prep = set('in on at by for of to with from into onto against beside near through during around over under as inside outside');
const filler = set('just really actually simply even very quite practically absolutely right still already own only personally personal');
const weak = set('thing things something anything everything one ones time times way another some all every each any it them this that which who someone nothing somewhere anywhere sure more less much many');
const light = set('use uses used using put puts putting take takes taking get gets getting make makes making go goes going leave leaves leaving do does doing try tries trying start starts starting need needs needing want wants wanting have has had having is are was were be been being am can could will would should might may must');
const numbers = /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single|double)$/;
const uncertain = /\b(?:might|may|could|would|should|perhaps|maybe|suppose|imagine|if|unless|no longer|used to|not|never|cannot|without|no|says?|said|claims?|promises?|promised|asked|told)\b|\b\w+n['’]t\b|\?\s*$/i;
const content = t => t.filter(w=>!articles.has(w)&&!personal.has(w)&&!prep.has(w)&&!connectors.has(w)&&!filler.has(w)&&!weak.has(w));
const strong = t=>content(t).filter(w=>!light.has(w)&&!numbers.test(w));
const key = t => {const c=content(t);return (light.has(c[0])&&strong(t).length>=2?c.slice(1):c).join(' ');};
function clean(t){return t.filter(w=>!articles.has(w)&&!personal.has(w)&&!filler.has(w));}
function trim(t){t=[...t];while(t.length&&(prep.has(t[0])||connectors.has(t[0])))t.shift();while(t.length&&((prep.has(t.at(-1))&&!['over','inside','outside'].includes(t.at(-1)))||connectors.has(t.at(-1))||light.has(t.at(-1))))t.pop();return t;}
function overlap(a,b){const x=new Set(a.split(' ')),y=new Set(b.split(' '));return [...x].filter(w=>y.has(w)).length/Math.max(x.size,y.size,1);}
// Raw extraction is never modified. The new search plan is separate from L1/L2 diagnostics.
export function buildGifSearchPlan(expression, raw, {maxQueries=5}={}){
 if(!raw?.safety?.eligible)return {queries:[],reason:'safety_blocked'};
 const source=String(expression??'').trim();if(!source)return {queries:[],reason:'empty_input'};
 const max=Math.min(5,Math.max(1,Math.floor(maxQueries)||1));
 // Only extract affirmative fragments from the independent portion before a causal explanation.
 // Do not erase negation, hypothetical scope or reported speech to fill the search budget.
 let scope=source;const cause=source.search(/\bbecause\b/i);
 if(uncertain.test(source)){if(cause>0&&!uncertain.test(source.slice(0,cause)))scope=source.slice(0,cause);else return {queries:[],reason:'scope_requires_existing_safe_search'};}
 const sourceWords=tokenize(scope),sourceSet=new Set(sourceWords);const candidates=new Map();
 const add=(tokens,level,base,origin)=>{
   const t=trim(clean(tokens)); const c=content(t),s=strong(t);const q=t.join(' ');const sig=key(t);
   if(t.length<2||t.length>8||c.length<2||c.length>5||s.length<2||!sig||t.some(w=>!sourceSet.has(w)||connectors.has(w))||uncertain.test(q))return;
   if(/^(?:is|are|was|were|am|has|have|had|can|will|could|would|should|might|may|needs?|wants?|tries?|trying|sure|getting|gone|finished|putting|using|making|stay|stays|gets? upset|gets? annoyed)\b/.test(q))return;
   if(/\b(?:covered|filled|gone|stay|stays|getting|finished|putting|using|making|containing|including|trying|becomes?|become|turns?|turning|breaks?|break|up|whether|sure|need|needs)\s*$/.test(q))return;
   if(/\b(?:myself|yourself|himself|herself|ourselves|themselves|directly|slightly|right|living|wide|every|each)\s*$/.test(q))return;
   if(/^(?:partner|he|she|they)\s+(?:refuses?|keeps?|leaves?|takes?|makes?|gets?|needs?|wants?|tries?)\s*$/.test(q))return;
   if(/\b(?:minute|minutes|hour|hours|night|morning|day)\s*$/.test(q)&&!/\b(?:every|all)\s+(?:minute|minutes|hour|hours|night|morning|day)\s*$/.test(q))return;
   if(t.some(w=>['it','them','this','that','which','who','whether','something','anything','everything'].includes(w)))return;
   const score=base+Math.min(s.length,4)*2-Math.abs(c.length-3)*1.5-(light.has(t[0])?2:0);
   const prev=candidates.get(sig);if(!prev||score>prev.score)candidates.set(sig,{query:q,level,origin,score,signature:sig});
 };
 // Split on visible clause boundaries, retaining activity + descriptive complement as a unit.
 const chunks=scope.split(/\b(?:even though|instead of|rather than|so that|to make sure|and|but|so|while|before|after|when|whenever|although|though|because|then)\b|[,;.!?]/i).map(x=>clean(tokenize(x))).filter(x=>x.length);
 for(const [i,t] of chunks.entries()){
   const level=i===0?1:2; const bonus=i===0?3:0;
   add(t,level,30+bonus,'source_clause');
   if(light.has(t[0]))add(t.slice(1),level,29+bonus,'focused_source_clause');
   // Keep the first meaningful activity phrase and its explicit complement.
   const cuts=t.map((w,j)=>j>0&&prep.has(w)?j:-1).filter(j=>j>0);
   for(const j of cuts){add(t.slice(0,j),level,21+bonus,'activity_phrase');}
   for(const [j,start] of cuts.entries()){
     const end=cuts[j+1]??t.length;const tail=t.slice(start+1,end);
     // A short object phrase is useful only when it is not an isolated location.
     if(['with','as','of'].includes(t[start]))add(tail,2,18,'descriptive_complement');
     if(t[start]==='in'&&t[start-1]==='covered')add(tail,2,30,'explicit_description');
     if(light.has(t[0])&&t[start]==='as')add([...t.slice(1,cuts[0]),...tail],2,27,'explicit_object_context');
   }
   // Contiguous 2-to-4 word self-contained spans from t (preserving prepositions/particles, skipping isolated location objects)
   for (let start = 0; start < t.length; start++) {
     if (prep.has(t[start]) || (start > 0 && prep.has(t[start - 1]))) continue;
     for (let len = 2; len <= 4 && start + len <= t.length; len++) {
       add(t.slice(start, start + len), level, 24 + bonus, 'compact_phrase');
     }
   }
 }
 for (const item of raw.level1 ?? []) {
   add(tokenize(typeof item === 'string' ? item : item.query), 1, 32, 'existing_extraction');
 }
 // Consume Level 2 candidates with the same grounding and scope checks.
 for (const item of raw.level2 ?? []) {
   if (item?.kind === 'direct_alternative_search' && item.source_spans?.length) {
     add(tokenize(item.query), 2, 34, 'existing_alternate_extraction');
   }
 }

 const ordered=[...candidates.values()].sort((a,b)=>b.score-a.score||a.query.length-b.query.length||a.query.localeCompare(b.query));
 const chosen=[]; const primary=ordered.find(q=>q.level===1);if(primary)chosen.push(primary);
 for(const q of ordered){if(chosen.some(x=>x.signature===q.signature||overlap(x.signature,q.signature)>=.8))continue;chosen.push(q);if(chosen.length>=max)break;}
 return {queries:chosen.slice(0,max).map(({signature,...q},i)=>({...q,level:i===0?1:2})),reason:chosen.length?null:'insufficient_distinct_source_phrases'};
}
// Input pools are already filtered by the existing provider relevance/content checks.
// Rank by existing provider order within each pool; interleave queries for diversity.
// The result is one list, never a separate L1/L2 gallery.
export function selectRecommendedGifs(pools,{eligible=false,maxGifs=5,minGifs=4}={}){
 if(!eligible)return {gifs:[],status:'safety_blocked'};
 const max=Math.min(5,Math.max(4,Math.floor(maxGifs)||5));const min=Math.min(max,Math.max(4,Math.floor(minGifs)||4));
 const seenIds=new Set(),seenMedia=new Set(),gifs=[];
 const normalizedMedia=v=>{if(typeof v!=='string'||!v.trim())return '';try{const u=new URL(v);return u.origin+u.pathname;}catch{return v.trim();}};
 const rows=(Array.isArray(pools)?pools:[]).filter(Array.isArray);
 for(let r=0;r<Math.max(0,...rows.map(p=>p.length))&&gifs.length<max;r++)for(const p of rows){
   if(gifs.length>=max)break;const g=p[r];if(!g||g.eligible===false||g.relevant===false)continue;
   const id=g.id==null?'':String(g.id).trim();const media=normalizedMedia(g.mediaUrl??g.url??g.gifUrl);
   if(!id&&!media)continue;if((id&&seenIds.has(id))||(media&&seenMedia.has(media)))continue;
   if(id)seenIds.add(id);if(media)seenMedia.add(media);gifs.push(g);
 }
 return {gifs,status:gifs.length>=min?'complete':'insufficient_relevant_results'};
}
