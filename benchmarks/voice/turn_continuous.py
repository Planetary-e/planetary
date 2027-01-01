"""EXP-179 follow-up. Keep original intonation. Run in the disposable folder."""
from pathlib import Path
import json

import numpy as np
import soundfile as sf


def main():
    directory = Path("continuous")
    directory.mkdir(exist_ok=True)
    key, clips = [], []
    for sample in json.loads(Path("inputs.json").read_text()):
        if sample["kind"] == "teach":
            continue
        data, sr = sf.read(sample["path"], dtype="float32")
        assert sr == 16000
        last = np.flatnonzero(abs(data) > .01)[-1]+1
        mid = min(range(int(.35*last), int(.65*last), 80),
                  key=lambda i: np.sum(data[i-160:i+160]**2))
        audio = np.concatenate((data[:mid], np.zeros(720*16, "f"), data[mid:last]))
        path = f"{len(key):03}.wav"
        sf.write(directory/path, np.pad(audio, (0,48000)), sr)
        key.append(dict(stage="test", speaker=sample["voice"], gap=720, end=len(audio)/16))
        clips.append(dict(path=path, lang=sample["lang"], prompt=""))
    assert len(key) == 48
    (directory/"clips.json").write_text(json.dumps(clips))
    (directory/"turn-key.json").write_text(json.dumps(key))


if __name__ == "__main__":
    main()
