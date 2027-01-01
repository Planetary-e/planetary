"""Paired first endpoint decisions and the separate playback test. No raw captions."""
from collections import defaultdict
import json
import math
from pathlib import Path
from statistics import mean, median
import subprocess
import sys

from score import BUILD, evaluate, stats


def records(path):
    with open(path) as source:
        yield from map(json.loads, source)


def early(t, end, duration):
    return t <= duration if end is None else t < end - 1e-6


def compare(executable):
    fixed, baseline, data = {}, {}, []
    for key, _, events in records("scores.jsonl"):
        fixed[key] = evaluate(events, 2500)
        baseline[key] = evaluate(events, BUILD)
        data.append(json.dumps(events))
    # Only observations go to Swift. Join the labels afterwards.
    run = subprocess.run(
        [executable], input="\n".join(data) + "\n", capture_output=True, check=True, text=True
    )
    decisions = {}
    for key, line in zip(fixed, run.stdout.splitlines(), strict=True):
        decisions[key] = [t if t >= 0 else math.inf for t in map(int, line.split())]
        assert baseline[key] == decisions[key][0], "baseline clock mismatch"
    groups = defaultdict(list)
    for h, lang, cohort, duration, spans in records("key.jsonl"):
        end = spans[-1]["start"] * 1000 if spans[-1]["label"] == "eot" else None
        if cohort == "general":
            cohort = "dev" if int(h[:2], 16) < 64 else "test"
        if end is None:
            cohort = "hold"
        groups[lang, cohort].append((h, lang, cohort, duration, end, decisions[h]))
    for group, rows in groups.items():
        print(*group, "fixed 2500", stats([fixed[row[0]] for row in rows], rows))
        for i, method in enumerate(["1222", "candidate"]):
            print(*group, method, stats([row[-1][i] for row in rows], rows))
        paired = [
            (old, new) for _, _, _, duration, end, (old, new) in rows
            if end is not None and end <= min(old, new) and max(old, new) <= duration + 4000
        ]
        if paired:
            print("paired", len(paired), "faster", sum(y < x for x, y in paired),
                  "slower", sum(y > x for x, y in paired),
                  "mean difference", round(mean(y - x for x, y in paired)))
        changes = [
            (early(old, end, duration), early(new, end, duration))
            for _, _, _, duration, end, (old, new) in rows
        ]
        print("prevented", changes.count((True, False)), "introduced", changes.count((False, True)))


def playback():
    groups = defaultdict(list)
    with open("detect.tsv") as detections:
        for line in detections:
            directory, key, duck, stop, restore = line.split()
            groups[directory].append((key, int(duck), int(stop), int(restore)))
    for directory, events in groups.items():
        root = Path(directory)
        legacy = {key: t for key, t, _ in records(root / "baseline.jsonl")}
        labels = dict(records(root / "truth.jsonl"))
        assert set(labels) == set(legacy) == {e[0] for e in events}
        assert len(labels) == len(events)
        samples = defaultdict(list)
        for key, duck, stop, restore in events:
            label = labels[key]
            if label in ("single", "overlap"):
                label = "speech"
            samples[label].append([legacy[key], duck, stop, restore])
        for label, rows in samples.items():
            for method, column in zip(["old", "duck", "stop", "restore"], zip(*rows)):
                observed = [t - 400 for t in column if 400 <= t <= 2000]
                print(directory, label, method, len(rows), "triggered", sum(0 < t <= 2000 for t in column),
                      "before", sum(0 < t < 400 for t in column), "within200", sum(t <= 200 for t in observed),
                      "median", median(observed) if observed and label != "quiet" else "-")


if __name__ == "__main__":
    if sys.argv[1:] == ["--timings"]:
        for key, time, _ in map(json.loads, sys.stdin):
            print(json.dumps([key, time, []]))
    elif len(sys.argv) > 1:
        compare(sys.argv[1])
    else:
        playback()
