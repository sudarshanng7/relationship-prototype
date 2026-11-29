"""Decode the independent labels and verify the frozen replay."""
from collections import Counter
from pathlib import Path
import json
import math

folder=Path(__file__).resolve().parent
def read(name): return json.loads((folder/(name+".json")).read_text())
def stable(row): return {k:v for k,v in row.items() if k!="ms"}
def p95(times):
    return round(sorted(times)[math.ceil(.95*len(times))-1],2)
def angles(row):return [c["text"] for c in row["candidates"]]
latest=read("holdout-after")
earlier=read("holdout-first-after")
assert [stable(r) for r in latest]==[stable(r) for r in earlier], "Independent review requires re-adjudication"
review=read("holdout-review")
key=read("holdout-key")
dims=("complete","predicate","actorObject","modifier","relations","factual","satisfactory")
summary={"independent":{},"teacher":{},"focused":{}}
for arm in ("before","after"):
    reviewed=[r[next(x for x,y in key[r["id"]].items() if y==arm)] for r in review]
    summary["independent"][arm]={k:{"pass":sum(x[k] is True for x in reviewed),"reviewed":sum(x[k] is not None for x in reviewed)} for k in dims}
    case=read("holdout-"+arm)
    summary["independent"][arm]["displayed"]=sum(bool(r["candidates"]) for r in case)
    summary["independent"][arm]["latency_p95_ms"]=p95([r["ms"] for r in case])
    teacher=read("teacher-"+arm)
    summary["teacher"][arm]={"completeExpectedSlots":sum(not r["errors"] for r in teacher),
        "cases":len(teacher),"displayed":sum(bool(r["candidates"]) for r in teacher)}
    focused=read("focused-"+arm)
    summary["focused"][arm]={scope:{
        "cases":len(sub),
        "displayed":sum(bool(r["candidates"]) for r in sub),
        "scope_signals":dict(Counter(r.get("stop","displayed") for r in sub)),
        "latency_p95_ms":p95([r["ms"] for r in sub])}
        for scope in ("controlled","known","protection") if (sub:=[r for r in focused if r["scope"]==scope])}
old=read("focused-before")
new=read("focused-after")
assert [r["id"] for r in old]==[r["id"] for r in new]
summary["preservation"]={"same_displayed_wording":sum(angles(a)==angles(b) for a,b in zip(old,new)),
    "same_protected_outcome":sum(a["scope"]=="protection" and a["outcome"]==b["outcome"] for a,b in zip(old,new)),
    "focused_rows":len(new),
    "changed_controlled_graphs":[a["id"] for a,b in zip(old,new) if a["scope"]=="controlled" and a.get("sharedGraph")!=b.get("sharedGraph")]}
print(json.dumps(summary,indent=2))
