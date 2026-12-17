"""Regression tests for generated wagon routes. No tile downloads required."""

import json
import unittest
from collections import defaultdict
from pathlib import Path

from build_road_network import crosses_grey_rock_dock

DATA = Path(__file__).resolve().parents[2] / "app" / "data"
EDGES = json.loads((DATA / "roadNetwork.json").read_text())["edges"]


class NetworkTests(unittest.TestCase):
    def test_grey_rock_dock(self):
        old_shortcut = [(902.9, 1276.1), (867.5, 1276.3)]
        self.assertTrue(crosses_grey_rock_dock(old_shortcut))
        self.assertTrue(crosses_grey_rock_dock(old_shortcut[::-1]))
        for edge in EDGES:
            self.assertFalse(
                crosses_grey_rock_dock(edge["points"]), (edge["a"], edge["b"])
            )

    def test_access_from_each_wagon_master(self):
        masters = {
            m["id"] for m in json.loads((DATA / "wagonMasters.json").read_text())
        }
        mainland = {
            t["id"]
            for t in json.loads((DATA / "traderLocations.json").read_text())
            if t["kind"] != "island"
        }
        # No marked road to Sandhaven, Verdant Paradise or Nightfell Expedition Camp.
        expected = mainland - {"mg-943299", "mg-943313", "mg-1044512"}
        links = defaultdict(set)
        for edge in EDGES:
            a, b = edge["a"], edge["b"]
            links[a].add(b)
            if a not in masters:
                links[b].add(a)
        for master in masters:
            seen = set()
            todo = list(links[master])
            while todo:
                trader = todo.pop()
                if trader not in seen:
                    seen.add(trader)
                    todo.extend(links[trader] - seen)
            self.assertEqual(expected, seen, master)


if __name__ == "__main__":
    unittest.main()
