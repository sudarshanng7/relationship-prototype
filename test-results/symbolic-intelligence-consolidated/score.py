from pathlib import Path
import json,csv,re,math
from collections import Counter
p=Path(__file__).resolve().parent
rows=json.loads((p/'all.json').read_text())
fresh=json.loads((p/'fresh-replay.json').read_text())
pack=json.loads((p/'review-pack.json').read_text())
labels={t:f for item in pack.values() for t,f in zip(item['texts'],item['known']) if f}
ordering={}
id=None
for line in (p/'review-worklist.txt').read_text().splitlines():
    if not line.startswith(' '):
        id=line.split()[0]
    else:
        ordering.setdefault(id,[]).append(int(line.split()[0]))
for line in (p/'new-ratings.txt').read_text().splitlines():
    id,*flags=line.split()
    for idx,flag in zip(ordering.pop(id),flags,strict=True):
        labels[pack[id]['texts'][idx]]=flag
assert not ordering,ordering
known89={'D'+json.loads(line)['id'] for line in (p/'frozen-89-review.jsonl').read_text().splitlines()}
scopegroups={
    **{name:[r for r in rows if r['corpus']==name and (r['eligible'] or name!='fixture')] for name in set(r['corpus'] for r in rows)},
    'fresh':fresh,'review89':[r for r in rows if r['id'] in known89],
    'automatic65':[r for r in rows if r['corpus']=='development' and r['id'].endswith('.1')],
}
def texts(r,arm):
    if arm=='unified':return [c['text'] for c in r['candidates']]
    if arm=='baseline':return r['baseline']
    return [c['text'] for c in (r.get('sourceResults') or {}).get(arm,[])]
def metrics(group,arm,review_all=True):
    count=[0,0,0,0]; reviewed=[]
    successful=set()
    for r in group:
        t=texts(r,arm)
        count[len(t)]+=1
        if not review_all:t=[line for line in t if line not in r['baseline']]
        elif any(line not in labels for line in t):
            raise RuntimeError((r['id'],arm,t))
        for line in t:
            flag=labels.get(line)
            if flag:
                reviewed.append(flag)
                if flag[3]=='1':successful.add(r['id'])
    return {'distribution':count,'reviewed':len(reviewed),'satisfactoryExpressions':len(successful),
        **{k:sum(f[i]=='1' for f in reviewed) for i,k in enumerate(('factual','relevant','natural','satisfactoryCandidates','genericOrUnsuitable'))}},successful
for name,group in sorted(scopegroups.items()):
    focus=name not in {'fixture','development'}
    print(name,len(group),'unified',metrics(group,'unified',focus)[0],
          'mixed',sum(len({c['source'] for c in r['candidates']})>1 for r in group))
    if focus:
        print(' baseline',metrics(group,'baseline')[0])
arms=('GTVH','previousCBCG','refinedCBCG','unified')
verified=scopegroups['verified']
sources={}
for arm in arms:
    scored,sources[arm]=metrics(verified,arm)
    print(arm,scored)
G=sources['GTVH']; C=sources['refinedCBCG']; P=sources['previousCBCG']; U=sources['unified']
for name,s in [('GTVH only',G-C),('refined CBCG only',C-G),('overlap',G&C),('theoretical union',G|C),('oracle misses',(G|C)-U),('unified surplus',U-(G|C)),('previous distinct',P-C),('refined distinct',C-P)]:
    print(name,len(s),sorted(s))
for k in ['development','fixture','verified']:
   group=scopegroups[k]
   print('inherited',k,Counter((r.get('gate'),bool(r['candidates'])) for r in group if r.get('inheritedCreativeBlocked')))
print('losses',[(r['id'],r.get('stop')) for r in rows if r['baseline'] and not r['candidates']])
with (p/'review-scored.json').open('w') as f:json.dump(labels,f,indent=2)
