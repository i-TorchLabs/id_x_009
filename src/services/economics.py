"""MMLU economics multiple-choice loading and exact-match scoring."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Mapping, Sequence

from .llm_client import LLMChatResult


def load_economics_samples(path: str | Path) -> list[Mapping[str, Any]]:
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    rows = payload.get("samples") if isinstance(payload, Mapping) else payload
    if not isinstance(rows, list) or not rows:
        raise ValueError("经济学样本文件必须包含非空 samples 数组")
    for row in rows:
        if not isinstance(row, Mapping) or not row.get("sample_id"):
            raise ValueError("经济学样本缺少 sample_id")
        if str(row.get("gold_reference", {}).get("answer", "")).strip() not in {"A", "B", "C", "D"}:
            raise ValueError(f"经济学样本答案标签非法: {row.get('sample_id')}")
    return rows


def score_economics_choice(answer: str, expected: str) -> dict[str, Any]:
    value = answer.strip().upper()
    if value.endswith((".", ")")):
        value = value[:-1]
    predicted = value if value in {"A", "B", "C", "D"} else None
    expected = expected.strip().upper()
    passed = predicted == expected
    return {
        "score": 100.0 if passed else 0.0,
        "status": "pass" if passed else ("unparseable" if predicted is None else "fail"),
        "predicted": predicted,
        "expected": expected,
    }


async def evaluate_economics_samples(client: Any, *, model: str, samples: Sequence[Mapping[str, Any]], max_tokens: int = 64) -> list[dict[str, Any]]:
    results = []
    for sample in samples:
        result: LLMChatResult = await client.chat(model=model, messages=[{"role": "user", "content": str(sample["model_input"]["prompt"])}], temperature=0.0, max_tokens=max_tokens)
        results.append({"sample_id": sample["sample_id"], "business_module": sample.get("subject", "economics"), "answer": result.answer, "score": score_economics_choice(result.answer, str(sample["gold_reference"]["answer"])), "requested_model": result.requested_model, "returned_model": result.returned_model, "response_id": result.response_id, "prompt_tokens": result.prompt_tokens, "completion_tokens": result.completion_tokens, "total_tokens": result.total_tokens, "latency_ms": result.latency_ms})
    return results
