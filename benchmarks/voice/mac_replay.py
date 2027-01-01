"""Paired EXP-179 clip replay plus a timing-only rescore of the archived EXP-181 events."""
from pathlib import Path
import json
import statistics
import sys
import subprocess
from evaluate import score

rows = json.loads(Path("inputs.json").read_text())
Path("clips.tsv").write_text("".join(f"{r['lang']}\t{r['path']}\n" for r in rows))
slices = []
scores = []
for folder in [Path("."), Path("continuous")]:
    observations = json.loads((folder/"turn-audio.json").read_text())
    semantic = (folder/"specialists-unpadded.jsonl").read_text().splitlines()
    for e, value in zip([e for row in observations for e in row["events"]], semantic, strict=True):
        scores.append(f"{e['audio_score']}\t{json.loads(value)['text_score']}\n")
    slices.append((folder,observations))
Path("scores.tsv").write_text("".join(scores))
results = subprocess.check_output(sys.argv[1:], text=True).splitlines()
predictions = [json.loads(x) for x in results[:len(rows)]]
assert len(set(x["path"] for x in predictions)) == len(rows)
test = [r for r in rows if r["kind"]!="teach"]
for model in ["tiny","parakeet"]:
    print(model,score(test,{x["path"]:{"raw":x[model]} for x in predictions}))
held = {x["path"] for x in predictions if x["held"]}
print("Held for review",sum(r["path"] in held for r in test),"/",len(test))
print("Median final ms",round(statistics.median(x["ms"] for x in predictions if x["path"] in {r["path"] for r in test}),1))
waits = iter(map(int,results[len(rows):]))
for folder,observations in slices:
    labels = json.loads((folder/"turn-key.json").read_text())
    for row in observations:
        for event in row["events"]:
            event["wait"] = next(waits)
    for policy in [1500,2500,"combined"]:
        early = missed = 0
        delays = []
        for row,key in zip(observations,labels,strict=True):
            if key["stage"]=="learn":
                continue
            for event in row["events"]:
                at = event["at"] + (event["wait"] if policy=="combined" else policy)
                if event["resume"] is not None and event["resume"] <= at:
                    continue
                if at > row["ms"]:
                    continue
                if at < key["end"]:
                    early += 1
                else:
                    delays.append(at-key["end"])
                break
            else:
                missed += 1
        print(folder,policy,"early",early,"missed",missed,"median ms",round(statistics.median(delays),1))
assert next(waits,None) is None
