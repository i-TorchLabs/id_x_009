import unittest

from x_models.id_x_009.scripts.build_business_suite import validate


class BusinessSuiteTests(unittest.TestCase):
    def setUp(self):
        self.rows = [dict(sample_id=f"q{i}", discipline="marketing", prompt=f"Question {i}",
                          expected_answer="A", metadata={"scorer": "choice_exact_match", "source_dataset": {"split": "test", "name": "qa", "repository": "test", "revision": "1", "license": "MIT"}})
                     for i in range(100)]

    def test_duplicate_prompt(self):
        self.rows[-1]["prompt"] = "  QUESTION  0  "
        with self.assertRaisesRegex(ValueError, "duplicate"):
            validate("marketing", self.rows)

    def test_invalid_choice(self):
        self.rows[-1]["expected_answer"] = "AB"
        with self.assertRaisesRegex(ValueError, "reference answer"):
            validate("marketing", self.rows)
