"""Evaluate the requested local speech classifier on archived prefix text only."""
import json
from pathlib import Path
import resource
import sys
import time
import unicodedata

import numpy as np
import onnxruntime as rt
from tokenizers import Tokenizer


def inferencer(model, clean):
    start = time.perf_counter()
    options = rt.SessionOptions()
    options.intra_op_num_threads = 4
    net = rt.InferenceSession(str(model), options, providers=["CPUExecutionProvider"])
    tokenizer = Tokenizer.from_file(str(model.with_name("tokenizer.json")))
    if "--unpadded" in sys.argv:
        tokenizer.no_padding()
    if "--pad128" in sys.argv:
        tokenizer.enable_padding(length=128, pad_id=0, pad_token="<pad>")
    tokenizer.enable_truncation(max_length=8192 if model.parent.name=="namo" else 512)

    def infer(text):
        begin = time.perf_counter()
        if clean:
            text = "".join(c for c in text.lower() if not unicodedata.category(c).startswith("P"))
        encoded = tokenizer.encode(text)
        inputs = {"input_ids": np.asarray([encoded.ids], dtype=np.int64),
                  "attention_mask": np.asarray([encoded.attention_mask], dtype=np.int64)}
        logits, = net.run(None, inputs)
        assert logits.shape == (1, 2)
        weights = np.exp(logits[0]-np.max(logits[0]))
        score = float(weights[1]/weights.sum())
        assert 0 <= score <= 1
        return dict(text_score=score, decision_ms=(time.perf_counter()-begin)*1000,
                    tokens=len(encoded.ids))

    print("load ms", round((time.perf_counter()-start)*1000))
    print("warmup", infer("How can I help?"))
    return infer


def main():
    rt.disable_telemetry_events()
    full = "--full" in sys.argv
    clean = "--plain" in sys.argv
    split = "--specialists" in sys.argv
    assert not (full and split)
    variant = "namo" + ("-full" if full else "") + ("-plain" if clean else "")
    if split:
        variant = "specialists" + ("-plain" if clean else "")
    if "--unpadded" in sys.argv:
        variant += "-unpadded"
    if "--pad128" in sys.argv:
        variant += "-pad128"
    models = {k: inferencer(Path(k)/("model.onnx" if full else "model_quant.onnx"), clean)
              for k in (("English","Spanish") if split else ("namo",))}
    for folder in (Path("."), Path("continuous")):
        clips = json.loads((folder/"turn-audio.json").read_text())
        texts = (folder/"turn-text.jsonl").read_text().splitlines()
        locales = [line.split("\t")[1] for line in Path(__file__).with_name("prompts.tsv").read_text().splitlines()[8:]]
        i = 0
        with (folder/(variant+".jsonl")).open("w") as out:
            for index, row in enumerate(clips):
                # Supplied language only, same assumption as TinyASR.
                english = index%4 < 2 if folder==Path(".") else locales[index//2]=="en"
                infer = models[("English" if english else "Spanish") if split else "namo"]
                for _ in row["events"]:
                    print(json.dumps(infer(json.loads(texts[i])["user"])), file=out)
                    i += 1
            assert i == len(texts)
    print("process peak MiB", round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/2**20))


if __name__ == "__main__":
    main()
