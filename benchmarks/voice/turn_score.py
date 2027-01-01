"""Join the separate key only after predictions have been saved."""
from copy import deepcopy
import json
from pathlib import Path
import random

import numpy as np
from turn_policy import first, Rhythm


def timing(values):
    return [round(float(x), 1) for x in np.percentile(values, [50, 95])] if values else []


def separation(events, value):
    """Probability that a true end outranks a pause. Ties count half."""
    pauses = [value(e) for e in events if e["resume"] is not None]
    endings = [value(e) for e in events if e["resume"] is None]
    return round(float(np.mean([int(a < b) + .5*(a == b) for a in pauses for b in endings])), 3)


def score(test, method, profile=None):
    early = missing = 0
    delays, plain = [], []
    for row, label in test:
        guard = profile.guard(label["speaker"]) if profile else 0
        at = first(row, method, guard)
        if at is None:
            missing += 1
        elif at < label["end"]:
            early += 1
        else:
            delays.append(at-label["end"])
            if not label["gap"]:
                plain.append(delays[-1])
    return dict(early=early, missing=missing, correct=len(delays),
                delay=timing(delays), plain=timing(plain))


def join(folder):
    audio = json.loads((folder/"turn-audio.json").read_text())
    events = [event for row in audio for event in row["events"]]
    decisions = (folder/"turn-scores.jsonl").read_text().splitlines()
    for event, line in zip(events, decisions, strict=True):
        event.update(json.loads(line))
    labels = json.loads((folder/"turn-key.json").read_text())
    return list(zip(audio, labels, strict=True))


def read():
    pairs = join(Path("."))
    assert len(pairs) == 120
    profile, pooled = Rhythm(), Rhythm()
    test = []
    for row, label in pairs:
        if label["stage"] == "learn":
            # Use observed silence on confirmed practice turns, never scripted gap length.
            for event in row["events"]:
                if event["resume"] is not None:
                    gap = event["resume"] - 20 - event["at"]
                    profile.confirm(label["speaker"], gap, permitted=True)
                    for speaker in {item["speaker"] for _, item in pairs}:
                        pooled.confirm(speaker, gap, permitted=True)
        else:
            test.append((row,label))
    assert len(test) == 96
    return test, profile, pooled


def main(continuous=False):
    test, profile, pooled = read()
    if continuous:
        test = join(Path("continuous"))
        assert len(test) == 48
    events = [e for row, _ in test for e in row["events"]]
    print("test candidates", len(events), "tokens", sum(e["tokens"] for e in events))
    for k in ["audio_score", "text_score"]:
        print(k, "AUC", separation(events, lambda e: e[k]))
    print("mean AUC", separation(events, lambda e: (e["audio_score"]+e["text_score"])/2))
    for k in ["audio_ms", "asr_ms", "decision_ms"]:
        print(k, timing([e[k] for e in events]))
    print("guards", {l["speaker"]:profile.guard(l["speaker"]) for _, l in test})
    for method in (250, 450, 500, 900, 1040, 1500, 2500, "B", "C", "D", "E", "F"):
        print(method, score(test, method, profile))
    print("pooled", score(test, "F", pooled))
    if not continuous:
        # Identical verbal prefixes with opposite outcomes, four voices each.
        pairs = [(6,16), (10,14), (11,15), (13,17)]
        matched = 0
        for i,j in pairs:
            for offset in range(4):
                a,b = [test[4*k+offset][0]["events"][0] for k in (i,j)]
                if a["at"] == b["at"] and all(abs(a[k]-b[k]) < .001
                                              for k in ("audio_score","text_score")):
                    matched += 1
        print("matched time and scores", matched, "of 16 pairs")
        ambiguous = [test[4*i+k] for i,_ in pairs for k in range(4)]
        print("early on matched prefixes",
              {m:score(ambiguous,m,profile)["early"] for m in (500,"C","D","E","F")})
    print("selective", score(test, "selective"), "eligible prefixes",
          sum(.15 <= e["audio_score"] < .9 for e in events))
    print("instant", score(test, "instant"))
    for method in ("D","E","F"):
        times = score(test, method, profile)
        if times["plain"]:
            wait = round(times["plain"][0]/20)*20
            print(method, "matched", wait, score(test, wait))
    for language in ("en","es"):
        names = ("Samantha","Daniel") if language == "en" else ("Mónica","Paulina")
        subset = [(r,l) for r,l in test if l["speaker"] in names]
        print(language, {m:score(subset,m,profile)["early"] for m in (500,"B","C","D","E","F")})
    shuffled = deepcopy(test)
    rng = random.Random(180)
    values = [e["text_score"] for e in events]
    controls = []
    for _ in range(100):
        rng.shuffle(values)
        for e, value in zip((e for row,_ in shuffled for e in row["events"]), values, strict=True):
            e["text_score"] = value
        controls.append(score(shuffled,"E"))
    print("E shuffled median early, median delay", np.median([s["early"] for s in controls]),
          np.median([s["delay"][0] for s in controls]))
    for _, label in test:
        profile.forget(label["speaker"])
    assert score(test,"F",profile) == score(test,"E")
    print("reset OK")


if __name__ == "__main__":
    import sys
    main("--continuous" in sys.argv)
