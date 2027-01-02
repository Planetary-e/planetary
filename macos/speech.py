"""Private, offline desktop speech worker. One language, one function, one voice session."""
import base64
import json
import os
from pathlib import Path
import sys

root = Path.cwd()
sys.path.insert(0, str(root / "packages"))
os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", TRANSFORMERS_OFFLINE="1",
                  TORCHINDUCTOR_CACHE_DIR=str(root), TOKENIZERS_PARALLELISM="false", OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="4")
import numpy as np


def say(**data):
    print(json.dumps(data, allow_nan=False), file=sys.__stdout__, flush=True)


def samples(value):
    pcm = np.frombuffer(base64.b64decode(value, validate=True), dtype="<f4")
    if not 0 < len(pcm) <= 16000*91 or not np.isfinite(pcm).all():
        raise ValueError()
    return pcm


class VoiceActivity:
    """One echo-cancelled playback stream. Keep only the Silero state and frame tail."""
    def __init__(self):
        import onnxruntime as rt
        opts = rt.SessionOptions()
        opts.intra_op_num_threads = 1
        self.model = rt.InferenceSession(str(root.parent / "Voice" / "vad.onnx"), opts,
                                         providers=["CPUExecutionProvider"])
        self.reset()

    def reset(self):
        self.state = np.zeros((2, 1, 128), dtype=np.float32)
        self.tail = np.zeros(64, dtype=np.float32)

    def push(self, pcm):
        # Silero at 16 kHz uses 512 fresh samples and 64 samples of context.
        if len(pcm) > 4096:
            raise ValueError()
        signal = np.concatenate((self.tail, pcm))
        evidence = []
        cursor = 0
        while cursor + 576 <= len(signal):
            output, self.state = self.model.run(None, {
                "input": signal[None, cursor:cursor+576], "state": self.state,
                "sr": np.asarray(16000, dtype=np.int64),
            })
            score = output.item()
            if not 0 <= score <= 1:
                raise ValueError()
            evidence.append(score)
            cursor += 512
        self.tail = signal[cursor:].copy()
        return evidence


def listen(lang):
    os.environ["USE_TORCH"] = "0"
    import onnxruntime as rt
    rt.disable_telemetry_events()
    import onnx_asr
    from tokenizers import Tokenizer
    from transformers import WhisperFeatureExtractor
    opts = rt.SessionOptions()
    opts.intra_op_num_threads = 4
    cpu = ["CPUExecutionProvider"]
    folder = Path("English" if lang == "en" else "Spanish")
    smart = rt.InferenceSession("smart.onnx", opts, providers=cpu)
    extract = WhisperFeatureExtractor(chunk_length=8)
    text = rt.InferenceSession(str(folder/"model_quant.onnx"), opts, providers=cpu)
    tok = Tokenizer.from_file(str(folder/"tokenizer.json"))
    tok.no_padding()
    tok.enable_truncation(max_length=512)
    final = onnx_asr.load_model("nemo-parakeet-tdt-0.6b-v3", "para", quantization="int8",
                                providers=cpu, sess_options=opts)

    captions = None
    if sys.platform == 'win32':
        sys.path.insert(0, str(root))
        from captions import Captions
        captions = Captions(lang)
    activity = None

    def handle(req):
        nonlocal activity
        if req["op"] == "endActivity":
            if activity is not None:
                activity.reset()
            say(done=True)
            return
        pcm = samples(req["pcm"])
        if req["op"] in ("beginActivity", "activity"):
            if activity is None:
                activity = VoiceActivity()
            if req["op"] == "beginActivity":
                activity.reset()
            frames = activity.push(pcm)
            if captions and req.get('captions'):
                say(frames=frames, text=captions.decode(pcm, req['op'] == 'beginActivity'))
            else:
                say(frames=frames)
            return
        if req["op"] == "final":
            if captions and req.get('captions'):
                original = captions.decode(None)
                try:
                    value = final.recognize(pcm, sample_rate=16000)
                except Exception:
                    value = ""
                say(text=value, original=original)
            else:
                say(text=final.recognize(pcm, sample_rate=16000))
        elif req["op"] == "turn" and 0 < len(req["text"]) <= 4096:
            window = np.pad(pcm[-128000:], (max(0, 128000-len(pcm)), 0))
            features = extract(window, sampling_rate=16000, do_normalize=True,
                               return_tensors="np").input_features
            acoustic = smart.run(None, {"input_features": features})[0].item()
            ids = tok.encode(req["text"])
            logits, = text.run(None, {"input_ids": np.asarray([ids.ids], dtype=np.int64),
                                       "attention_mask": np.asarray([ids.attention_mask], dtype=np.int64)})
            weights = np.exp(logits[0]-np.max(logits[0]))
            say(acoustic=acoustic, semantic=float(weights[1]/weights.sum()))
        else:
            raise ValueError()
    return handle


def speak(lang):
    import torch
    from pocket_tts import TTSModel
    torch.set_num_threads(4)
    name, voice = ("english", "alba") if lang == "en" else ("spanish", "lola")
    model = TTSModel.load_model(config=Path(f"pocket/{name}.yaml"))
    state = model.get_state_for_audio_prompt(Path(f"pocket/{voice}.safetensors"))

    def handle(req):
        if req["op"] != "render" or not 0 < len(req["text"]) <= 512:
            raise ValueError()
        torch.manual_seed(42)
        total = 0
        for part in model.generate_audio_stream(state, req["text"]):
            pcm = part.detach().cpu().numpy().reshape(-1).astype("<f4")
            total += len(pcm)
            if total > model.sample_rate*75 or not np.isfinite(pcm).all():
                raise ValueError()
            if len(pcm):
                say(rate=model.sample_rate, audio=base64.b64encode(pcm).decode("ascii"))
        say(done=True)
    return handle


if __name__ == "__main__":
    sys.stdout = sys.stderr
    role, language = sys.argv[1:]
    if language not in ("en", "es"):
        raise ValueError()
    worker = {"listen": listen, "speak": speak}[role](language)
    say(ready=True)
    while line := sys.stdin.buffer.readline(8_000_000):
        if not line.endswith(b"\n"):
            break
        try:
            worker(json.loads(line))
        except Exception:
            say(error=True)
