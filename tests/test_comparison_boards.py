import json
import unittest
from types import SimpleNamespace

from x_models.id_x_009.src.services.comparison_boards import _build_boards


def row(model_id=1, samples=("a", "b"), snapshots=("finance-v2",), **changes):
    fields = dict(model_id=model_id, name=f"model-{model_id}", vendor="vendor",
                  backend="api", composite_score=75.0, complete_usage=True,
                  cost_per_task=1.5, latency_p50=None, throughput=None, task_uid="latest",
                  sample_ids=samples, fingerprint=json.dumps({"dataset": snapshots}))
    return SimpleNamespace(**(fields | changes))


class ComparisonBoardsTests(unittest.TestCase):
    def test_latest_per_model_and_exact_sample_set(self):
        boards = _build_boards([
            row(), row(task_uid="old"), row(2, samples=("b", "a")),
            row(3, samples=("a", "c")), row(4, snapshots=("finance-v1",)),
        ])
        self.assertEqual([len(b.models) for b in boards], [2, 1, 1])
        self.assertEqual([m.task_uid for m in boards[0].models], ["latest", "latest"])
        self.assertEqual(len({b.key for b in boards}), 3)

    def test_missing_usage_and_zero_cost_keep_score(self):
        board, = _build_boards([row(complete_usage=False), row(2, cost_per_task=0), row(3)])
        self.assertEqual([m.cost_usd for m in board.models], [None, None, 1.5])
        self.assertEqual([m.score for m in board.models], [75.0] * 3)

    def test_historical_and_revised_scorers_are_separate(self):
        revised = row(fingerprint=json.dumps({"dataset": ["finance-v2"], "scoring_protocol": "dataset-v2"}))
        boards = _build_boards([revised, row()])
        self.assertEqual({board.scoring_protocol for board in boards}, {"legacy", "dataset-v2"})

    def test_invalid_identity_is_excluded(self):
        self.assertEqual(_build_boards([row(fingerprint="broken"), row(snapshots=()),
                                        row(samples=("a", "a")), row(samples=())]), [])
