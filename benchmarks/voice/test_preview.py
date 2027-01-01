"""Event clock regressions without inference."""
import unittest

from preview_score import replay


def event(at, resume=None):
    return dict(at=at, resume=resume, audio_score=.99, text_score=.99,
                audio_ms=10, asr_ms=20, decision_ms=4, lookup_ms=1, prepare_ms=40)


class Replay(unittest.TestCase):
    def test_deadline_is_a_lower_bound(self):
        row = dict(events=[event(1000)], ms=4000)
        self.assertEqual(replay(row,500,0,"serial"), (1500,1540,1))
        self.assertEqual(replay(row,500,0,"late"), (1500,1500,1))
        self.assertEqual(replay(row,"D",0,"spec"), (1250,1260,1))

    def test_cancel_before_arming(self):
        row = dict(events=[event(1000,1400),event(2000)], ms=4000)
        self.assertEqual(replay(row,500,0,"late"), (2500,2500,1))
        self.assertEqual(replay(row,500,0,"spec"), (2500,2500,2))

    def test_preparing_early_can_cause_a_false_start(self):
        row = dict(events=[event(1000,1520),event(2000)], ms=4000)
        self.assertEqual(replay(row,500,0,"serial"), (1500,2540,2))
        self.assertEqual(replay(row,500,0,"spec"), (1500,1500,1))

    def test_equal_timestamp_favors_speaker(self):
        row = dict(events=[event(1000,1500),event(2000)], ms=4000)
        self.assertEqual(replay(row,500,0,"spec"), (2500,2500,2))


if __name__=="__main__":
    unittest.main()
