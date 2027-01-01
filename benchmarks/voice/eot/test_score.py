"""Synthetic clocks only. No download or inference."""

import math
import unittest

from score import aligned, evaluate, stats, tune

BUILD = ("min", 0.9, 0.65, 1500, 2000, 2600)


def sample(end):
    return ("x", "es", "test" if end else "hold", 3200, end, [])


class Replay(unittest.TestCase):
    def test_exploratory_guard_requires_both_low(self):
        from score import first

        events = [[240, 4000, 240, 0, 0.01, 0.09, 0]]
        self.assertEqual(first(events, BUILD, extend=True)[0], 3840)
        events[0][5] = 0.5
        self.assertEqual(first(events, BUILD, extend=True)[0], 2640)

    def test_conflict_guard_and_floor(self):
        def at(a, b, g=0):
            return evaluate([[240, 4000, 240, g, a, b, 0]], BUILD)

        self.assertEqual(at(0.9, 0.91), 1520)
        self.assertEqual(at(0.9, 0.65), 2000)
        self.assertEqual(at(0.99, 0.1), 2640)
        self.assertEqual(at(0.99, 0.99, 2200), 2240)

    def test_no_delayed_result_after_resumption(self):
        stale = [1600, 1600, 1600, 0, 0.98, 0.98, 0]
        self.assertEqual(evaluate([stale], BUILD), math.inf)
        self.assertEqual(evaluate([stale], 500), 1600)
        later = [2200, 5000, 240, 0, 0.98, 0.98, 0]
        self.assertEqual(evaluate([stale, later], BUILD), 3480)

    def test_first_endpoint_only(self):
        event = [240, 3000, 240, 0, 0.98, 0.98, 0]
        self.assertEqual(evaluate([event, [4200, 5800, 240, 0, 0.99, 0.99, 0]], BUILD), 1520)
        result = stats([1520, 2400, math.inf], [sample(1800)] * 3)
        self.assertEqual((result["early"], result["miss"], result["p50"]), (1, 1, 600))

    def test_no_padding_a_truncated_hold(self):
        result = stats([3200, 3201, math.inf], [sample(None)] * 3)
        self.assertEqual((result["early"], result["miss"], result["p50"]), (1, 0, None))

    def test_labels_only_for_reference(self):
        with self.assertRaises(AssertionError):
            tune([sample(1800)])
        ref = {("x", "general"): [(0, 490, 0.99, False), (1800, 3200, 0.99, True)]}
        self.assertEqual(aligned(sample(1800), ref, 500), 2300)


if __name__ == "__main__":
    unittest.main()
