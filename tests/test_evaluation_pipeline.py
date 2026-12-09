import asyncio
import unittest
from types import SimpleNamespace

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

    def test_registered_scorers_use_metadata_and_keep_gold_out_of_prompts(self):
        class AnswerClient(FakeClient):
            answer = "101"

            async def chat(self, **kwargs):
                result = await super().chat(**kwargs)
                self.messages = kwargs["messages"]
                result.answer = self.answer
                return result

        client = AnswerClient()
        row = SimpleNamespace(sample_id="f1", prompt="Compute the value.", expected_answer="100",
                              metadata_json='{"scorer":"finqa_numeric","absolute_tolerance":2}')
        sample = EvalSample.from_dataset_row(row, "business")
        evaluation, = asyncio.run(evaluate_samples(client, model="test", samples=[sample]))
        self.assertEqual((evaluation.score, evaluation.score_status), (100.0, "pass"))
        self.assertEqual(client.messages, [{"role": "user", "content": row.prompt}])
        row.expected_answer = "A"
        row.metadata_json = '{"scorer":"choice_exact_match"}'
        sample = EvalSample.from_dataset_row(row, "business")
        client.answer = "B. Option A is incorrect."
        evaluation, = asyncio.run(evaluate_samples(client, model="test", samples=[sample]))
        self.assertEqual((evaluation.score, evaluation.score_status), (0.0, "fail"))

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
