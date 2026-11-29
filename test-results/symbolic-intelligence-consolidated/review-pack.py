from pathlib import Path
import json,csv
p=Path(__file__).resolve().parent
rows=json.loads((p/'all.json').read_text())
prior=json.loads((p/'prior-controlled-refined.json').read_text())['rows']
prior={r['id']:r for r in prior}
old_flags={(r['arm'],r['id']):r['flags'].split() for r in csv.DictReader(open(p/'review.tsv'),delimiter='\t')}
existing={r['id']:r['flags'].split() for r in csv.DictReader(open(p/'frozen-single-perspective-review.tsv'),delimiter='\t')}
review_ids={'D'+json.loads(line)['id'] for line in (p/'frozen-89-review.jsonl').read_text().splitlines()}
previous={}
packs={}
for r in rows+json.loads((p/'fresh-replay.json').read_text()):
    id=r['id']; corpus=r.get('corpus','fresh'); oracle=corpus=='verified'
    scope=('verified' if oracle else 'review89' if id in review_ids else corpus)
    focused= scope in {'verified','review89','heldout','challenge','fresh'}
    # Include both standalone pools and the previous experiment for identical-facts scoring.
    groups={k:[c['text'] for c in v] for k,v in (r.get('sourceResults') or {}).items()}
    groups['unified']=[c['text'] for c in r['candidates']]
    groups['automaticBaseline']=r['baseline']
    if oracle:
        prev=prior[id[1:]]
        for a,k in [('B','texts'),('D','candidates')]:
            texts=prev[a].get(k,[])
            texts=[x if isinstance(x,str) else x['text'] for x in texts]
            for t,flag in zip(texts,old_flags.get((a,id[1:]),[]),strict=True):
                previous[t]=flag
    if id.startswith('D'):
        for t,flag in zip(r['baseline'],existing.get(id,[])):
            previous[t]=flag
    if oracle and not groups.get('previousCBCG'):
        groups['previousCBCG']=[]
    if oracle and not groups.get('GTVH'):
        groups['GTVH']=[]
    if oracle and not groups.get('refinedCBCG'):
        groups['refinedCBCG']=[]
    texts=list(dict.fromkeys(t for k,v in groups.items() for t in v if focused or k=='unified' and t not in r['baseline']))
    if texts:
        packs[id]={'scope':scope,'input':r.get('text',r.get('input')), 'groups':groups,'texts':texts}
for item in packs.values():
    item['known']=[previous.get(text) for text in item['texts']]
(p/'review-pack.json').write_text(json.dumps(packs,indent=2))
seen=set()
for id,item in packs.items():
    undetermined=[]
    for i,(t,f) in enumerate(zip(item['texts'],item['known'])):
        if not f and t not in seen:
            undetermined.append((i,t));seen.add(t)
    if undetermined:
        print(id,item['scope'],item['input'])
        for i,t in undetermined:print(f' {i} {t}')
