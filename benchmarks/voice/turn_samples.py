"""Render isolated fictional fragments. Only the evaluator reads the key."""
import json
from pathlib import Path
import subprocess

import numpy as np
import soundfile as sf

VOICES = (("Samantha", "Daniel"), ("Mónica", "Paulina"))
# Faster and slower conversational patterns, independent of language.
GAPS = ((0, 320, 420, 540, 620, 720, 800, 1150, 1600),
        (0, 540, 720, 880, 1050, 1280, 1440, 320, 1800))


def segment(text, voice, rate):
    path = Path("fragment.wav")
    subprocess.run(["say", "-v", voice, "-r", str(rate), "-o", str(path),
                    "--data-format=LEI16@16000", text], check=True)
    audio, sr = sf.read(path, dtype="float32")
    assert sr == 16000 and audio.ndim == 1
    active = np.flatnonzero(abs(audio) > .01)
    assert len(active) > 10, "macOS speech synthesis unavailable"
    return audio[active[0]:active[-1]+1]


def render():
    key, clips = [], []
    folder = Path("turns")
    folder.mkdir(exist_ok=True)
    for line in Path(__file__).with_name("turns.tsv").read_text().splitlines():
        stage, index, *parts = line.split("|")
        for lang, voices in enumerate(VOICES):
            prompt, first, last = parts[lang*3:lang*3+3]
            for person, voice in enumerate(voices):
                rate = 185 - 20*person
                data = segment(first, voice, rate)
                gap = GAPS[person][int(index)]
                assert bool(last) == bool(gap)
                if last:
                    data = np.concatenate((data, np.zeros(16*gap, "f"), segment(last, voice, rate)))
                path = folder / f"{len(key):03}.wav"
                sf.write(path, np.pad(data, (1600, 48000)), 16000)
                clips.append(dict(path=str(path), lang=("en","es")[lang], prompt=prompt))
                key.append(dict(stage=stage, speaker=voice, gap=gap, end=100+len(data)/16))
    Path("clips.json").write_text(json.dumps(clips))
    Path("turn-key.json").write_text(json.dumps(key))


if __name__ == "__main__":
    render()
