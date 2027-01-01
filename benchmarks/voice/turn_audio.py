"""Prefix-only replay. Neither test annotations nor future samples enter the decision models."""
import json
from pathlib import Path
import time

import numpy as np
import onnxruntime as rt
import soundfile as sf
from transformers import WhisperFeatureExtractor
from asr import tiny


def acoustic():
    rt.disable_telemetry_events()
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = 4
    net = rt.InferenceSession("smart.onnx", opts, providers=["CPUExecutionProvider"])
    extract = WhisperFeatureExtractor(chunk_length=8)

    def predict(audio):
        window = np.pad(audio[-128000:], (max(0, 128000-len(audio)), 0))
        batch = extract(window, sampling_rate=16000, do_normalize=True,
                        return_tensors="np").input_features
        return float(net.run(None, {"input_features": batch})[0].item())

    return predict


def observations(audio, lang, prompt, smart, decode, text):
    # Score the first 200 ms of each silence, recording the next onset
    # only for the cancellation simulator after scoring that prefix.
    heard = False
    events = []
    for stop in range(320, len(audio)+1, 320):
        now = stop//16
        audible = np.mean(audio[stop-320:stop]**2) > .01**2
        if audible:
            if events and events[-1]["resume"] is None:
                events[-1]["resume"] = now
            heard = True
            last = now
        elif heard and now-last == 200:
            prefix = audio[:stop]
            start = time.perf_counter()
            score = smart(prefix)
            middle = time.perf_counter()
            transcript, _ = decode(prefix, lang, None)
            finish = time.perf_counter()
            print(json.dumps({"assistant": prompt, "user": transcript}), file=text)
            events.append(dict(at=last, resume=None, audio_score=score,
                               audio_ms=(middle-start)*1000, asr_ms=(finish-middle)*1000))
    return events


def main():
    smart, decode, stream = acoustic(), tiny(False), tiny(True)
    rows = []
    with open("turn-text.jsonl", "w") as text:
        for clip in json.loads(Path("clips.json").read_text()):
            audio, sr = sf.read(clip["path"], dtype="float32")
            assert sr == 16000
            _, meta = stream(audio, clip["lang"], None)
            eou = [ms for ms, p in meta.get("eou", []) if p > .5]
            events = observations(audio, clip["lang"], clip["prompt"], smart, decode, text)
            rows.append(dict(ms=len(audio)/16, tiny=min(eou, default=None), events=events))
    Path("turn-audio.json").write_text(json.dumps(rows))


if __name__ == "__main__":
    main()
