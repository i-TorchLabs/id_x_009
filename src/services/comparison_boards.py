"""Compare completed runs on identical dataset snapshots and observed sample IDs."""

import hashlib
import json
import math

from sqlalchemy import and_, func, or_, select

from ..models.x_models import EvalResult, EvalSampleResult, EvalTask, Model, get_session
from ..schemas.x_schemas import ComparisonBoardType, ComparisonModelType


def _comparison_scope(fingerprint):
    try:
        data = json.loads(fingerprint or "{}")
    except (ValueError, TypeError):
        return None
    values = data.get("dataset") if isinstance(data, dict) else None
    if not isinstance(values, list) or not values:
        return None
    if not all(isinstance(value, str) and value.strip() for value in values):
        return None
    protocol = data.get("scoring_protocol", "legacy")
    if not isinstance(protocol, str) or not protocol:
        return None
    return tuple(sorted(values)), protocol


def _build_boards(rows):
    boards = {}
    seen = set()
    for row in rows:  # newest completed result first
        scope = _comparison_scope(row.fingerprint)
        if not scope or not math.isfinite(row.composite_score):
            continue
        snapshots, protocol = scope
        samples = sorted(row.sample_ids)
        if not samples or len(set(samples)) != len(samples):
            continue
        identity = json.dumps([scope, samples], ensure_ascii=False, separators=(",", ":"))
        key = hashlib.sha256(identity.encode()).hexdigest()
        if (key, row.model_id) in seen:
            continue
        seen.add((key, row.model_id))
        if key not in boards:
            boards[key] = ComparisonBoardType(
                key=key, snapshots=list(snapshots), scoring_protocol=protocol,
                sample_count=len(samples), models=[]
            )
        cost = row.cost_per_task
        known_cost = row.complete_usage and cost is not None and math.isfinite(cost) and cost > 0
        boards[key].models.append(ComparisonModelType(
            model_id=row.model_id, name=row.name, vendor=row.vendor, backend=row.backend,
            score=row.composite_score, cost_usd=cost if known_cost else None,
            latency_ms=row.latency_p50, throughput=row.throughput, task_uid=row.task_uid,
        ))
    return sorted(boards.values(), key=lambda b: (-len(b.models), b.snapshots, b.key))


async def comparison_boards():
    sample = EvalSampleResult
    usage = and_(
        sample.prompt_tokens.is_not(None), sample.completion_tokens.is_not(None),
        sample.prompt_tokens + sample.completion_tokens > 0,
    )
    observed = (
        select(
            sample.task_id, sample.model_id,
            func.array_agg(sample.sample_id).label("sample_ids"),
            func.bool_and(usage).label("complete_usage"),
        )
        .group_by(sample.task_id, sample.model_id)
        .having(
            func.bool_and(sample.score_status.in_(("pass", "fail", "unparseable"))),
            func.bool_or(or_(usage, sample.total_tokens > 0, sample.response_id != "")),
        ).subquery()
    )
    query = (
        select(
            EvalResult.model_id, Model.name, Model.vendor, EvalTask.backend,
            EvalTask.fingerprint, EvalTask.task_uid, EvalResult.composite_score,
            EvalResult.cost_per_task, EvalResult.latency_p50, EvalResult.throughput,
            observed.c.sample_ids, observed.c.complete_usage,
        )
        .select_from(EvalResult)
        .join(EvalTask, EvalResult.task_id == EvalTask.id)
        .join(Model, EvalResult.model_id == Model.id)
        .join(observed, and_(observed.c.task_id == EvalResult.task_id,
                             observed.c.model_id == EvalResult.model_id))
        .where(EvalTask.status == "Done", EvalTask.model_id == EvalResult.model_id)
        .order_by(EvalResult.created_at.desc().nulls_last(), EvalResult.id.desc())
    )
    async with get_session()() as session:
        return _build_boards((await session.execute(query)).all())
