"""评测集四维标签（评测对象 / 学科领域 / 核心领域 / 来源）。

与前端 ``web/src/utils/datasetTaxonomy.ts`` 保持同一套 id 约定；
种子与 ORM 以本模块为权威来源。
"""
from __future__ import annotations

import json
from typing import Any, Mapping, Optional, Sequence

TAG_DIMS = ("target", "subject", "core", "source")

EMPTY_TAGS: dict[str, list[str]] = {
    "target": [],
    "subject": [],
    "core": [],
    "source": [],
}

# domain_key → 四维标签
DOMAIN_TAXONOMY: dict[str, dict[str, list[str]]] = {
    "reasoning": {
        "target": ["llm"],
        "subject": ["math", "info"],
        "core": ["science_reason"],
        "source": ["opensource"],
    },
    "language": {
        "target": ["llm"],
        "subject": ["info"],
        "core": ["instruction"],
        "source": ["opensource"],
    },
    "alignment": {
        "target": ["llm"],
        "subject": ["info", "psychology"],
        "core": ["safety"],
        "source": ["opensource"],
    },
    "longctx": {
        "target": ["llm"],
        "subject": ["info"],
        "core": ["task_exec"],
        "source": ["opensource"],
    },
    "multimodal": {
        "target": ["multimodal"],
        "subject": ["info"],
        "core": ["cross_modal", "image"],
        "source": ["opensource"],
    },
    "business": {
        "target": ["llm"],
        "subject": ["math", "info"],
        "core": ["science_reason", "task_exec"],
        "source": ["opensource"],
    },
}

# 按数据集名称覆盖四维标签（优先于能力域默认；FinQA / 会计 / 经济 → 自研）
NAME_TAXONOMY_OVERRIDES: tuple[tuple[tuple[str, ...], dict[str, list[str]]], ...] = (
    (
        ("finqa", "accounting", "economics"),
        {
            "target": ["llm"],
            "subject": ["math", "info"],
            "core": ["science_reason", "task_exec"],
            "source": ["selfdev"],
        },
    ),
)

DOMAIN_LABEL_TO_KEY: dict[str, str] = {
    "客观知识与推理": "reasoning",
    "语言与生成": "language",
    "对齐与安全": "alignment",
    "长上下文": "longctx",
    "多模态": "multimodal",
    "业务专项": "business",
    "reasoning": "reasoning",
    "language": "language",
    "alignment": "alignment",
    "longctx": "longctx",
    "longcontext": "longctx",
    "multimodal": "multimodal",
    "business": "business",
}


def normalize_domain_key(
    domain: Optional[str] = None,
    domain_key: Optional[str] = None,
    name: Optional[str] = None,
) -> Optional[str]:
    if domain_key:
        key = domain_key.strip().lower()
        if key in DOMAIN_TAXONOMY:
            return key
        mapped = DOMAIN_LABEL_TO_KEY.get(domain_key.strip())
        if mapped:
            return mapped
    if domain:
        raw = domain.strip()
        mapped = DOMAIN_LABEL_TO_KEY.get(raw)
        if mapped:
            return mapped
        compact = raw.lower().replace(" ", "")
        if compact in DOMAIN_TAXONOMY:
            return compact
    if name:
        n = name.lower()
        if "mmmu" in n or "mmbench" in n or "vision" in n:
            return "multimodal"
        if "safety" in n or "align" in n:
            return "alignment"
        if "long" in n or "ruler" in n:
            return "longctx"
        if "fin" in n or "business" in n:
            return "business"
        if "arena" in n or "gen" in n:
            return "language"
        if "mmlu" in n or "reason" in n:
            return "reasoning"
    return None


BUSINESS_SUITE_SUBJECTS = {
    f"business-suite-{subject}-100": subject
    for subject in ("finance", "economics", "accounting", "marketing", "management")
}


def tags_for_name(name: Optional[str]) -> Optional[dict[str, list[str]]]:
    """按数据集名称返回覆盖标签；无匹配时返回 None。"""
    if not name:
        return None
    lowered = name.lower()
    if lowered in BUSINESS_SUITE_SUBJECTS:
        return {**DOMAIN_TAXONOMY["business"], "subject": [BUSINESS_SUITE_SUBJECTS[lowered]]}
    if lowered == "finqa-reviewed-test-100":
        return {d: list(DOMAIN_TAXONOMY["business"][d]) for d in TAG_DIMS}
    for needles, tags in NAME_TAXONOMY_OVERRIDES:
        if any(needle in lowered for needle in needles):
            return {d: list(tags[d]) for d in TAG_DIMS}
    return None


def resolve_tags(
    *,
    domain: Optional[str] = None,
    domain_key: Optional[str] = None,
    name: Optional[str] = None,
    tags: Optional[Mapping[str, Any]] = None,
) -> dict[str, list[str]]:
    """名称覆盖优先（FinQA/会计/经济 → 自研），其次显式 tags，再按 domain 推导。"""
    by_name = tags_for_name(name)
    if by_name is not None:
        return by_name
    normalized = normalize_tags(tags)
    if any(normalized[d] for d in TAG_DIMS):
        return normalized
    key = normalize_domain_key(domain=domain, domain_key=domain_key, name=name)
    if key and key in DOMAIN_TAXONOMY:
        return {d: list(DOMAIN_TAXONOMY[key][d]) for d in TAG_DIMS}
    return {
        "target": ["llm"],
        "subject": ["info"],
        "core": [],
        "source": ["opensource"],
    }


def normalize_tags(tags: Optional[Mapping[str, Any]]) -> dict[str, list[str]]:
    out = {d: [] for d in TAG_DIMS}
    if not tags:
        return out
    for dim in TAG_DIMS:
        raw = tags.get(dim)
        if isinstance(raw, str) and raw.strip():
            out[dim] = [raw.strip()]
        elif isinstance(raw, Sequence) and not isinstance(raw, (str, bytes)):
            out[dim] = [str(x).strip() for x in raw if str(x).strip()]
    return out


def tags_to_json(tags: Mapping[str, Sequence[str]]) -> str:
    payload = {d: list(tags.get(d) or []) for d in TAG_DIMS}
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


def tags_from_json(raw: Optional[str | Mapping[str, Any]]) -> dict[str, list[str]]:
    if raw is None:
        return {d: [] for d in TAG_DIMS}
    if isinstance(raw, Mapping):
        return normalize_tags(raw)
    try:
        parsed = json.loads(raw)
    except (TypeError, ValueError, json.JSONDecodeError):
        return {d: [] for d in TAG_DIMS}
    if not isinstance(parsed, Mapping):
        return {d: [] for d in TAG_DIMS}
    return normalize_tags(parsed)


def matches_tag_filter(
    tags: Mapping[str, Sequence[str]],
    *,
    target: Optional[Sequence[str]] = None,
    subject: Optional[Sequence[str]] = None,
    core: Optional[Sequence[str]] = None,
    source: Optional[Sequence[str]] = None,
) -> bool:
    """维度内 OR、维度间 AND；某维未选则不限制。"""
    selected = {
        "target": list(target or []),
        "subject": list(subject or []),
        "core": list(core or []),
        "source": list(source or []),
    }
    for dim in TAG_DIMS:
        picked = [x for x in selected[dim] if x]
        if not picked:
            continue
        have = set(tags.get(dim) or [])
        if not any(p in have for p in picked):
            return False
    return True
