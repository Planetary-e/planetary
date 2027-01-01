"""Use the packaged, network-denied Planetary workers. No reference labels."""

import base64
import json
import subprocess
import sys
import time
from pathlib import Path


def start(lang):
    pack = Path(sys.argv[1]).resolve()
    child = subprocess.Popen(
        [
            "/usr/bin/sandbox-exec",
            "-f",
            pack / "speech-profile.sb",
            pack / "python/bin/python3.12",
            "-I",
            "-S",
            "-B",
            pack / "speech.py",
            "listen",
            lang,
        ],
        cwd=pack,
        env=dict(PATH="/usr/bin:/bin", HOME="/var/empty", LANG="en_US.UTF-8"),
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
    )
    try:
        if not json.loads(child.stdout.readline()).get("ready"):
            raise RuntimeError("Speech worker unavailable")
    except Exception:
        child.terminate()
        child.wait()
        raise
    return child


def scores(model, h, events):
    with open(h + ".pcm", "rb") as f:
        for t, until, gap, guard, caption in events:
            f.seek(max(0, t - 8000) * 64)
            pcm = f.read(min(8000, t) * 64).ljust(min(8000, t) * 64, b"\0")
            before = time.perf_counter()
            model.stdin.write(
                json.dumps(
                    dict(op="turn", pcm=base64.b64encode(pcm).decode(), text=caption)
                ).encode()
                + b"\n"
            )
            model.stdin.flush()
            result = json.loads(model.stdout.readline())
            delay = round((time.perf_counter() - before) * 1000, 2)
            yield [t, until, gap, guard, result["acoustic"], result["semantic"], delay]


# The decoder feeds caption prefixes over a pipe. Never save them as results.
def main():
    tasks = dict(line.split() for line in open("tasks.tsv"))
    workers = {}
    try:
        with open("scores.jsonl", "x") as out:
            for line in sys.stdin:
                h, interrupt, events = json.loads(line)
                lang = tasks.pop(h)
                if lang not in workers:
                    workers[lang] = start(lang)
                values = list(scores(workers[lang], h, events))
                print(json.dumps([h, interrupt, values]), file=out)
        if tasks:
            raise ValueError("incomplete replay")
    finally:
        for worker in workers.values():
            worker.terminate()
            worker.wait()


if __name__ == "__main__":
    main()
