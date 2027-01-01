"""Join labels only after capturing scores. All time units in milliseconds."""

import json
import math
import sys
from collections import defaultdict
from itertools import product
from pathlib import Path

import numpy as np

BUILD = ("min", 0.9, 0.65, 1500, 2000, 2600)


def load():
    scores = {}
    for line in open("scores.jsonl"):
        if not line.endswith("\n"):
            continue
        h, _, events = json.loads(line)
        assert h not in scores
        scores[h] = events
    cases = []
    for h, lang, group, duration, spans in map(json.loads, open("key.jsonl")):
        end = spans[-1]["start"] * 1000 if spans[-1]["label"] == "eot" else None
        split = ("dev" if int(h[:2], 16) < 64 else "test") if group == "general" else group
        if end is None:
            split = "hold"
        if h not in scores:
            if group == "general" or "--general" not in sys.argv:
                raise ValueError("incomplete replay")
            continue
        cases.append((h, lang, split, duration, end, scores[h]))
    return cases


def stats(times, cases):
    early = near = miss = 0
    good = []
    for t, (_, _, _, duration, end, _) in zip(times, cases, strict=True):
        if end is None:
            early += int(t <= duration)
        elif t > duration + 4000:
            miss += 1
        elif t < end - 1e-6:
            early += 1
            near += int(t >= end - 100)
        else:
            good.append(t - end)
    return dict(
        n=len(cases),
        early=early,
        near=near,
        miss=miss,
        ok=len(good),
        p50=round(float(np.median(good))) if good else None,
        p95=round(float(np.percentile(good, 95))) if good else None,
    )


def first(events, rule, tick=80, *, extend=False):
    for start, last, gap, guard, a, b, _ in events:
        if isinstance(rule, int):
            duration = rule
            compute = 0
        else:
            mode, hi, mid, fast, medium, slow = rule
            score = {"min": min(a, b), "acoustic": a, "semantic": b, "geo": math.sqrt(a * b)}[mode]
            duration = max(guard, fast if score >= hi else medium if score >= mid else slow)
            if extend and max(a, b) < 0.10:
                duration = max(duration, 3800)
            compute = tick
        at = start + max(compute, 80 * math.ceil((duration - gap) / 80))
        if at <= last:
            return at, (a, b)
    return math.inf, None


def evaluate(events, rule, tick=80):
    return first(events, rule, tick)[0]


def loss(times, cases):
    failures = 0
    total = 0
    for lang in ("en", "es"):
        block = [t - c[4] for t, c in zip(times, cases) if c[1] == lang]
        errors = sum(t < -1e-6 for t in block)
        failures += max(0, errors - (len(block) - 1) // 100)
        total += sum(t if t >= -1e-6 and math.isfinite(t) else 5000 for t in block)
    return failures, total


def tune(cases):
    assert set(r[2] for r in cases) == {"dev"}

    def quality(rule):
        return loss([evaluate(c[-1], rule) for c in cases], cases)

    rules = (
        r
        for r in product(
            ["min", "geo", "acoustic", "semantic"],
            [0.9, 0.97, 0.99, 0.999],
            [0.4, 0.65, 0.8, 0.9],
            [320, 480, 800, 1200, 1500],
            [800, 1200, 1600, 2000],
            [2200, 2600, 3200, 3800],
        )
        if r[1] > r[2] and r[3] < r[4]
    )
    return min(rules, key=quality), min(range(320, 3801, 20), key=quality)


def reference():
    import duckdb

    # Public model scores for exactly these clips at the official 200 ms score point.
    rows = duckdb.sql("""
    with clips as materialized (
        select id, language, cohort, silence_spans, sha256(audio.bytes) as digest
        from '*.parquet'
    )
    select d.digest,d.cohort,p.timestamp,p.p_eot,
           d.silence_spans[p.span_index+1] as span
    from clips d join 'refs/*.parquet' p using (id,language)
    where abs(p.silence_dur-0.2)<0.00001
    order by p.span_index
    """).fetchall()
    result = defaultdict(list)
    for h, group, t, p, span in rows:
        assert abs(t - span["start"] - 0.2) < 0.002
        result[h, group].append(
            (span["start"] * 1000, span["end"] * 1000, p, span["label"] == "eot")
        )
    return result


def aligned(c, ref, rule):
    h, lang, split, duration, end, _ = c
    group = {"dev": "general", "test": "general", "hold": "short_turns"}.get(split, split)
    pauses = ref[h, group]
    if end is not None:
        assert pauses and pauses[-1][-1]
    for start, until, p, eot in pauses:
        if isinstance(rule, int):
            delay = rule
        else:
            _, hi, mid, fast, medium, slow = rule
            delay = fast if p >= hi else medium if p >= mid else slow
        if eot or start + delay < until:
            return start + delay
    return math.inf


def main():
    cases = load()
    if "--general" not in sys.argv:
        assert len(cases) == 2688 and len({c[0] for c in cases}) == 2601
    dev = [c for c in cases if c[2] == "dev"]
    assert len(dev) == 189
    tuned, fixed = tune(dev)
    print("chosen", tuned, fixed)
    profile = BUILD[1:]
    rules = {str(ms): ms for ms in (500, 1500, 2000, 2500, 2600)}
    rules.update({mode: (mode, *profile) for mode in ("acoustic", "semantic", "min")})
    rules.update(tuned=tuned, constant=fixed)
    ref = reference()
    summary = {}
    for split, lang in product(["test", "dev", "accented", "short_turns", "hold"], ["en", "es"]):
        if "--general" in sys.argv and split not in ("test", "dev"):
            continue
        sample = [r for r in cases if r[1] == lang and r[2] == split]
        if not sample:
            continue
        key = lang + "-" + split
        summary[key] = {}
        print(key, "n early near miss ok p50 p95")

        def record(name, times):
            s = stats(times, sample)
            summary[key][name] = s
            print(name, *s.values())

        for name, rule in rules.items():
            record(name, [evaluate(c[-1], rule) for c in sample])
        record("extended", [first(c[-1], BUILD, extend=True)[0] for c in sample])
        record("twoTicks", [evaluate(c[-1], rules["min"], 160) for c in sample])
        for name in ["500", "1500", "2500", "min", "tuned"]:
            record("ref" + name, [aligned(c, ref, rules[name]) for c in sample])
    if "--general" not in sys.argv:
        Path("summary.json").write_text(
            json.dumps(dict(rule=tuned, constant=fixed, metrics=summary), indent=2) + "\n"
        )


if __name__ == "__main__":
    main()
