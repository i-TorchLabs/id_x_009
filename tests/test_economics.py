import json
import tempfile
import unittest
from pathlib import Path

from x_models.id_x_009.src.services.economics import load_economics_samples, score_economics_choice


class EconomicsTests(unittest.TestCase):
    def test_choice_scoring(self):
        self.assertEqual(score_economics_choice("A.", "A")["status"], "pass")
        self.assertEqual(score_economics_choice("The answer is C", "A")["status"], "unparseable")

    def test_rejects_ambiguous_or_explanatory_answers(self):
        for answer in ("A. or B", "A and C", "Apple", ""):
            self.assertEqual(score_economics_choice(answer, "A")["status"], "unparseable")

    def test_loads_samples_wrapper(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "samples.json"
            path.write_text(json.dumps({"samples": [{"sample_id": "s", "gold_reference": {"answer": "A"}}]}))
            self.assertEqual(len(load_economics_samples(path)), 1)


if __name__ == "__main__":
    unittest.main()
