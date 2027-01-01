"""In-memory barge-in probe. Separate mic and playback buffers, no speakers or device."""
from pathlib import Path
import json

import numpy as np
import soundfile as sf

from turn_policy import Turn
from turn_score import timing


def replay(reply, microphone):
    turn = Turn()
    turn.schedule(turn.epoch, 0, 0, 250)
    assert turn.tick(250)
    output = np.zeros_like(reply)
    for start in range(0, len(reply), 320):
        capture = microphone[start:start+320]
        if turn.playing:
            output[start:start+320] = reply[start:start+320]
        if len(capture) and np.mean(capture**2) > .01**2 and turn.speech():
            stop = start + len(capture)
            break
    else:
        raise AssertionError("Playback continued over speech")
    assert output[:stop].any() and not output[stop:].any()
    return stop


def main():
    test = json.loads(Path("clips.json").read_text())[24:]
    reply, _ = sf.read(test[-1]["path"], dtype="float32")
    reply = reply[np.flatnonzero(abs(reply)>.01)[0]:]
    delays = []
    for i, sample in enumerate(test):
        speech, _ = sf.read(sample["path"], dtype="float32")
        mic = np.pad(speech, (16*(120+i%20), 0))
        onset = np.flatnonzero(abs(mic)>.01)[0]
        delays.append((replay(reply, mic)-onset)/16)
    print("isolated channel playback stops", len(delays), "frame delay ms", timing(delays))


if __name__ == "__main__":
    main()
