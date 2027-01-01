"""Replay the same recorded preparation costs with different start and release times."""
import json
from pathlib import Path
import sys

from turn_policy import forecast, first
from turn_score import join, read, separation, timing


def load(folder, variant):
    rows = join(folder)
    events = [e for row, _ in rows for e in row["events"]]
    render = json.loads((folder/"render.json").read_text())
    lines = (folder/(variant+".jsonl")).read_text().splitlines()
    for event, line, metrics in zip(events, lines, render, strict=True):
        if variant != "turn-scores":
            event.update(json.loads(line))
        event.update(metrics)
        if metrics.get("empty"):
            raise ValueError("Missing provisional transcript")
    return [(row, label) for row,label in rows if label["stage"]=="test"]


def replay(row, method, guard, mode):
    # Handle resume as the next speech frame, not as a feature of the classifier.
    busy = rendering = 0
    drafts = 0
    endpoint = audible = None
    for event in row["events"]:
        at, resume = event["at"], event["resume"]
        delay, work = forecast(event, method if method!="strict" else "E", guard)
        if method=="strict":
            delay = 450 if min(event["audio_score"],event["text_score"])>=.9 else 1500
        start = max(at+200,busy)
        if resume is not None and resume<=start:
            continue
        # The fixed timer also needs the transcript to answer, but never waits
        # for a decision model. For E/F, acoustic classification runs first.
        if isinstance(method,int):
            work = event["asr_ms"]
        busy = start+work
        ready = start+event["asr_ms"]+(event["audio_ms"] if method in ("E","F","strict") else 0)
        commit = max(at+delay, busy)
        if endpoint is None and (resume is None or commit<resume) and commit<=row["ms"]:
            endpoint = commit
        begin = ready if mode!="serial" else commit
        if mode=="late":
            # Only arm once the model has actually supplied a deadline.
            begin = max(busy, commit-60)
        if resume is not None and resume<=begin:
            continue
        synth = max(begin+event["lookup_ms"],commit if mode=="text" else 0,rendering)
        if resume is not None and resume<=synth:
            continue
        drafts += 1
        rendering = synth+event["prepare_ms"]-event["lookup_ms"]
        release = max(rendering,commit)
        if resume is not None and resume<=release:
            continue
        if release<=row["ms"]:
            audible = release
            break
    return endpoint, audible, drafts


def report(rows,profile,method):
    early = missing = 0
    delays = []
    paired = []
    results = {m:[] for m in ("serial","text","spec","late")}
    for row,label in rows:
        guard = profile.guard(label["speaker"])
        for mode,values in results.items():
            values.append(replay(row,method,guard,mode))
        endpoint = results["spec"][-1][0]
        if method!="strict":
            assert endpoint == first(row,method,guard)
        if endpoint is None:
            missing += 1
        elif endpoint < label["end"]:
            early += 1
        else:
            delays.append(endpoint-label["end"])
        times = [v[-1][1] for v in results.values()]
        if all(t is not None and t>=label["end"] for t in times):
            paired.append(times[0]-times[2])
    print("policy",method,"early",early,"miss",missing,"delay",timing(delays),
          "paired",len(paired),"save",timing(paired))
    for mode,values in results.items():
        late = [t-k["end"] for (_,t,_),(_,k) in zip(values,rows) if t is not None]
        print(mode,"false",sum(t<0 for t in late),"miss",len(rows)-len(late),
              "onset",timing([t for t in late if t>=0]),
              "extra drafts",sum(v[2] for v in values)-len(late))


def main():
    _,profile,_ = read()
    for folder in (Path("."),Path("continuous")):
        for variant in ["turn-scores","namo",*sys.argv[1:]]:
            rows = load(folder,variant)
            events = [e for row,_ in rows for e in row["events"]]
            print(folder,variant,"n",len(events),"auc",separation(events,lambda e:e["text_score"]),
                  "decision ms",timing([e["decision_ms"] for e in events]),
                  "tokens",sum(e["tokens"] for e in events))
            if variant=="turn-scores":
                print("lookups us",timing([e["lookup_ms"]*1000 for e in events]),
                      "preparation ms",timing([e["prepare_ms"] for e in events]),
                      "matches",sum(e["match"] for e in events))
            for method in ([500,1040,1500,"D","E","F","strict"] if variant=="namo" else ["D","E","F"]):
                report(rows,profile,method)


if __name__=="__main__":
    main()
