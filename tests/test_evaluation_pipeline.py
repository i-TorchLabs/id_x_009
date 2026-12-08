import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

from x_models.id_x_009.src.services.financebench import FinanceBenchSample

from x_models.id_x_009.src.services.evaluation_pipeline import (
    EvalSample,
    aggregate_scores,
    evaluate_samples,
    score_exact_match,
)


class FakeClient:
    async def chat(self, *, model, messages, temperature, max_tokens):
        return SimpleNamespace(
            answer="Paris",
            requested_model=model,
            returned_model=model,
            response_id="fake-response",
            finish_reason="stop",
            prompt_tokens=10,
            completion_tokens=2,
            total_tokens=12,
            latency_ms=1.5,
        )


class EvaluationPipelineTests(unittest.TestCase):
    def test_exact_match_normalizes_case_and_whitespace(self):
        self.assertEqual(score_exact_match("  PARIS\n", "paris"), 100.0)
        self.assertEqual(score_exact_match("London", "paris"), 0.0)
        self.assertIsNone(score_exact_match("Paris", None))

    def test_exact_match_accepts_short_gold_inside_answer(self):
        self.assertEqual(
            score_exact_match("The capital is Paris.", "Paris"), 100.0
        )
        self.assertEqual(score_exact_match("Answer: 323", "323"), 100.0)

    def test_dataset_scorers_use_gold_only_for_scoring(self):
        client = FakeClient()
        choice = EvalSample("econ-1", "business", "Choose an option.", "A", "choice_exact_match")
        numeric = FinanceBenchSample("fin-1", "Calculate the total.", (), "42.0", 42.0, 0.05, "", "business")
        finance = EvalSample("fin-1", "business", numeric.prompt, "42.0", numeric_reference=numeric)
        clean = asyncio.run(client.chat(model="test", messages=[], temperature=0, max_tokens=64))
        choice_result = SimpleNamespace(**{**vars(clean), "answer": "A. or B"})
        numeric_result = SimpleNamespace(**{**vars(clean), "answer": "42.03"})
        client.chat = AsyncMock(side_effect=[choice_result, numeric_result])

        results = asyncio.run(evaluate_samples(client, model="test", samples=[choice, finance]))

        self.assertEqual([(row.score, row.score_status) for row in results],
                         [(0.0, "unparseable"), (100.0, "pass")])
        self.assertEqual(
            [call.kwargs["messages"][0]["content"] for call in client.chat.await_args_list],
            [choice.prompt, finance.prompt],
        )

    def test_evaluate_samples_and_aggregate(self):
        samples = [
            EvalSample(
                sample_id="q1",
                domain="reasoning",
                prompt="What is the capital of France?",
                expected_answer="paris",
            ),
            EvalSample(
                sample_id="q2",
                domain="language",
                prompt="Give the answer.",
            ),
        ]
        evaluations = asyncio.run(
            evaluate_samples(FakeClient(), model="test-model", samples=samples)
        )
        self.assertEqual(len(evaluations), 2)
        self.assertEqual(evaluations[0].score, 100.0)
        self.assertIsNone(evaluations[1].score)
        aggregate = aggregate_scores(
            evaluations,
            {"reasoning": 0.3, "language": 0.2},
        )
        self.assertEqual(aggregate["domain_scores"], {"reasoning": 100.0})
        self.assertEqual(aggregate["composite_score"], 30.0)


if __name__ == "__main__":
    unittest.main()
