"""Handwritten timing policy v1. All times are milliseconds on a replay clock."""
from dataclasses import dataclass
import math


def wait_ms(probability, guard=0):
    if not 0 <= probability <= 1:
        raise ValueError("Invalid completion score")
    if probability >= .9:
        return 250
    for lower, ms in ((.65, 450), (.4, 900), (.15, 1500), (0, 2500)):
        if probability >= lower:
            return max(ms, guard)


class Rhythm:
    """One local session. Only learn a gap when its resumption was confirmed."""
    def __init__(self):
        self._guards = {}

    def confirm(self, speaker, gap, *, permitted):
        if not permitted:
            raise PermissionError("Practice requires permission")
        if not math.isfinite(gap) or gap < 0:
            raise ValueError("Invalid gap")
        self._guards[speaker] = max(self.guard(speaker), min(2000, gap+80))

    def guard(self, speaker):
        return self._guards.get(speaker, 0)

    def forget(self, speaker):
        self._guards.pop(speaker, None)


@dataclass
class Turn:
    epoch: int = 0
    due: float | None = None
    playing: bool = False

    def speech(self):
        stop = self.playing
        self.playing = False
        self.epoch += 1
        self.due = None
        return stop

    def schedule(self, epoch, at, ready, delay):
        if epoch == self.epoch:
            self.due = max(at + delay, ready)

    def tick(self, now):
        if self.due is not None and now >= self.due:
            self.due = None
            self.playing = True
            return True
        return False


def forecast(event, method, guard):
    a, d = event["audio_score"], event["text_score"]
    audio_work = event["audio_ms"]
    text_work = event["asr_ms"] + event["decision_ms"]
    if method == "selective":
        method = "E" if .15 <= a < .9 else "C"
    if method == "instant":
        return wait_ms((a+d)/2), 0
    if method == "C":
        return wait_ms(a), audio_work
    if method == "D":
        return wait_ms(d), text_work
    if method in ("E", "F"):
        return wait_ms((a+d)/2, guard if method == "F" else 0), audio_work+text_work
    if isinstance(method, (int, float)):
        return method, 0
    raise ValueError(method)


def first(row, method, guard=0):
    if method == "B":
        return row["tiny"]
    turn = Turn()
    busy_until = 0
    for event in row["events"]:
        at, resume = event["at"], event["resume"]
        delay, work = forecast(event, method, guard)
        started = max(at+200, busy_until)
        if resume is not None and resume <= started:
            turn.speech()
            continue
        busy_until = started+work
        epoch = turn.epoch
        if resume is not None and resume <= busy_until:
            turn.speech()
        turn.schedule(epoch, at, busy_until, delay)
        due = turn.due
        if due is not None and (resume is None or due < resume) and turn.tick(row["ms"]):
            return due
        turn.speech()
    return None
