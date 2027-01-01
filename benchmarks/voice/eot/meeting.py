"""Generate timing-only labels for a public, natural English meeting."""

import hashlib
import json
import random
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict

import soundfile as sf


def prepare(meeting):
    data, rate = sf.read("meeting.wav", dtype="float32")
    assert rate == 16000 and data.ndim == 1
    words = []
    with zipfile.ZipFile("labels.zip") as archive:
        for ch in "ABCDE" if meeting == "EN2001a" else "ABCD":
            root = ET.fromstring(archive.read("words/" + meeting + "." + ch + ".words.xml"))
            for w in root.findall("w"):
                if w.get("punc") or not w.get("starttime") or not w.get("endtime"):
                    continue
                start, end = float(w.get("starttime")), float(w.get("endtime"))
                if end > start:
                    words.append((start, end, ch))
    groups = []
    for a, b, ch in sorted(words):
        if not groups or a > groups[-1][1] + 0.45:
            groups.append([a, b, {ch}])
        else:
            groups[-1][1] = max(b, groups[-1][1])
            groups[-1][2].add(ch)
    trials = defaultdict(list)
    for i, (a, b, people) in enumerate(groups[1:-1], 1):
        gap = a - groups[i - 1][1]
        if gap >= 2.6:
            trials["quiet"].append(a - 2.2)
        if gap < 0.6:
            continue
        if b - a >= 1.5:
            trials["overlap" if len(people) > 1 else "single"].append(a - 0.4)
        if b - a <= 0.45 and groups[i + 1][0] > a + 1.6:
            trials["brief"].append(a - 0.4)
    print({k: len(v) for k, v in trials.items()})
    randomizer = random.Random(183)
    with open("tasks.tsv", "w") as f, open("truth.jsonl", "w") as g:
        for k, starts in sorted(trials.items()):
            randomizer.shuffle(starts)
            for ts in starts[:60]:
                start = round(ts * rate)
                chunk = data[start : start + rate * 2]
                assert len(chunk) == rate * 2
                h = hashlib.sha256(chunk).hexdigest()
                chunk.tofile(h + ".pcm")
                print(h, "en", sep="\t", file=f)
                print(json.dumps([h, k]), file=g)


prepare(sys.argv[1])
