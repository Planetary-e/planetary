"""Exploratory first speech detection. No live playback, no upload."""

import json
import sys
from collections import defaultdict

sys.path.insert(0, sys.argv[1] + "/packages")
import numpy as np
import onnxruntime as rt

rt.disable_telemetry_events()
opts = rt.SessionOptions()
opts.intra_op_num_threads = 1
net = rt.InferenceSession(sys.argv[2] + "/vad.onnx", opts, providers=["CPUExecutionProvider"])


def speech(audio):
    signal = np.pad(audio, (64, 0))
    state = np.zeros((2, 1, 128), np.float32)
    count = 0
    for i in range(0, len(audio) - 511, 512):
        prob, state = net.run(
            None,
            dict(input=signal[None, i : i + 576], state=state, sr=np.array(16000, dtype=np.int64)),
        )
        count = count + 1 if prob.item() > 0.5 else 0
        if count >= 3:
            return (i + 512) // 16
    return 0


def energy(audio):
    loud = np.mean(audio.reshape(-1, 320) ** 2, axis=1) >= 0.000064
    for i in range(4, len(loud) + 1, 4):
        if loud[:i].sum() >= 9 and loud[max(0, i - 24) : i].any():
            return i * 20
    return 0


def results(name, values):
    groups = defaultdict(list)
    for h, k in map(json.loads, open("truth.jsonl")):
        groups[k].append(values[h])
    for k, times in groups.items():
        valid = [x - 400 for x in times if 400 <= x <= 2000]
        print(
            name,
            k,
            len(times),
            "pre",
            sum(0 < x < 400 for x in times),
            "within200",
            sum(x <= 200 for x in valid),
            "detected",
            len(valid),
            "median/p95",
            np.percentile(valid, [50, 95]) if valid else "-",
        )


current = {h: t for h, t, _ in map(json.loads, sys.stdin)}
results("current", current)
for fn in [energy, speech]:
    results(fn.__name__, {h: fn(np.fromfile(h + ".pcm", np.float32)) for h in current})
