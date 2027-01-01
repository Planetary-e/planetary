"""Audit the earliest trigger in the shipping rule and replay one exploratory change."""

import sys
from collections import Counter

from score import BUILD, first, load


def audit(cases):
    for lang, group in sorted(set((r[1], r[2]) for r in cases)):
        if group == "dev" or ("--general" in sys.argv and group != "test"):
            continue
        errors = Counter()
        for _, language, split, duration, end, events in cases:
            if (language, split) != (lang, group):
                continue
            t, pair = first(events, BUILD)
            if t <= duration if end is None else t < end - 1e-6:
                errors[
                    "both low" if max(pair) < 0.10 else "both high" if min(pair) >= 0.9 else "other"
                ] += 1
        print(lang, group, "1222 early", dict(errors))


if __name__ == "__main__":
    audit(load())
