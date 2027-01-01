"""Run with the standard library only. Tests exercise virtual time."""
import unittest
from turn_policy import first, Rhythm, Turn, wait_ms


def candidate(at=400, resume=None, work=10):
    return dict(at=at, resume=resume, audio_score=.95, text_score=.95,
                audio_ms=10, asr_ms=20, decision_ms=work)


class Turns(unittest.TestCase):
    def test_wait(self):
        for p, ms in zip((.1,.15,.4,.65,.9), (2500,1500,900,450,250)):
            self.assertEqual(wait_ms(p), ms)
        with self.assertRaises(ValueError):
            wait_ms(float("nan"))

    def test_permission_and_reset(self):
        profile = Rhythm()
        with self.assertRaises(PermissionError):
            profile.confirm("a", 900, permitted=False)
        self.assertEqual(profile.guard("a"), 0)
        profile.confirm("a", 900, permitted=True)
        self.assertEqual(wait_ms(.7,profile.guard("a")), 980)
        self.assertEqual(profile.guard("b"), 0)
        self.assertEqual(wait_ms(.91,profile.guard("a")), 250)
        profile.forget("a")
        self.assertEqual(wait_ms(.7,profile.guard("a")), 450)

    def test_no_rescue_or_lookahead(self):
        row = dict(ms=4000, events=[candidate(resume=680),candidate(2000)])
        self.assertEqual(first(row,"E"),650)
        self.assertEqual(first(row,500),2500)
        row["events"][0]["resume"] = 650
        self.assertEqual(first(row,"E"),2250)

    def test_slow_or_late_decision(self):
        row = dict(ms=4000, events=[candidate(resume=720,work=1200),candidate(1200)])
        self.assertEqual(first(row,"E"),1870)
        row["ms"] = 1700
        self.assertIsNone(first(row,"E"))

    def test_cancel_and_interrupt(self):
        turn = Turn()
        old = turn.epoch
        turn.schedule(old, 0, 240, 450)
        self.assertFalse(turn.tick(440))
        self.assertFalse(turn.speech())
        turn.schedule(old, 0, 500, 450)
        self.assertFalse(turn.tick(510))
        turn.schedule(turn.epoch, 700, 950, 250)
        self.assertTrue(turn.tick(950))
        self.assertTrue(turn.speech())
        self.assertFalse(turn.playing)
        self.assertFalse(turn.speech())


if __name__ == "__main__":
    unittest.main()
