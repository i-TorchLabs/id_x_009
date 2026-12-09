import unittest

from x_models.id_x_009.scripts.audit_finqa_samples import execute, screen


class TestFinqaReleaseAudit(unittest.TestCase):
    def test_table_and_percentage_programs(self):
        context = [{"table": [["net sales", "$1,000", "200"]]}]
        self.assertEqual(execute("table_average(net sales, none)", context), 600)
        self.assertEqual(execute("table_max(net sales, none)", context), 1000)
        with self.assertRaisesRegex(ValueError, "ambiguous_table_row"):
            execute("table_max(net sales, none)", context * 2)
        self.assertAlmostEqual(execute("subtract(8.75%, 2%)"), 0.0675)

    def test_explicit_percentage_scaling(self):
        row = {"sample_id": "percent", "model_input": {"prompt": "rate?", "context": [{"text": "1 of 4"}]},
               "gold_reference": {"gold_program": "divide(1, 4), multiply(#0, const_100)",
                                  "official_answer": "25%"}}
        valid, review, _ = screen([row])
        self.assertEqual(valid[0]["gold_reference"]["independently_recalculated_answer"], "25.0")
        self.assertFalse(review)
