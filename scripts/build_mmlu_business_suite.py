"""Rebuild four multiple-choice subject banks from pinned CAIS MMLU test files."""
import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

import pyarrow.parquet as parquet

RELEASE = Path(__file__).resolve().parents[1] / "data/business_suite"
SUBJECTS = {
    "economics": {"high_school_microeconomics": 34, "high_school_macroeconomics": 33, "econometrics": 33},
    "accounting": {"professional_accounting": 100},
    "marketing": {"marketing": 100},
    "management": {"management": 100},
}
MISSING_MEDIA = re.compile(r"\b(?:figure|diagram|exhibit|graph|table)\s+(?:shown|below|above|provided|\d+)|\b(?:following|above|below)\s+(?:figure|diagram|graph|table)\b|<image>", re.I)


def normalize(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def select_rows(subject, raw, review, limit, seen):
    eligible = []
    reasons = Counter()
    for index, row in enumerate(raw):
        question = row["question"].strip()
        choices = [x.strip() for x in row["choices"]]
        stem = normalize(question)
        if review.get(str(index)) not in {None, "ok"}:
            reasons["review_excluded"] += 1
        elif row["subject"] != subject or not question or len(choices) != 4 or not all(choices) or row["answer"] not in range(4):
            reasons["invalid_fields"] += 1
        elif len(set(map(normalize, choices))) != 4:
            reasons["repeated_options"] += 1
        elif MISSING_MEDIA.search(question):
            reasons["external_exhibit_reference"] += 1
        elif stem in seen:
            reasons["duplicate_stem"] += 1
        else:
            seen.add(stem)
            eligible.append((index, question, choices, row["answer"]))

    # Keep surviving rows from the previous 20-item snapshots where applicable.
    def priority(entry):
        index = entry[0]
        historical = subject not in {"marketing", "management"} and index < 20
        return review.get(str(index)) != "ok", not historical, hashlib.sha256(f"{subject}/test/{index}".encode()).digest()

    selected = sorted(sorted(eligible, key=priority)[:limit])
    if len(selected) < limit - 5:
        raise ValueError(f"{subject}: only {len(selected)} eligible rows for quota {limit}")
    return selected, dict(reasons)


def build(cache, output):
    source = json.loads((RELEASE / "mmlu_sources.json").read_text())
    seen = set()
    audit = {}
    for discipline, subjects in SUBJECTS.items():
        bank = []
        for subject, limit in subjects.items():
            info = source["files"][subject]
            url = f'{source["repository"]}/resolve/{source["revision"]}/{info["path"]}'
            path = cache / (subject + ".parquet")
            if not path.exists():
                with urlopen(url, timeout=60) as response:
                    path.write_bytes(response.read())
            if hashlib.sha256(path.read_bytes()).hexdigest() != info["sha256"]:
                raise ValueError(f"Source checksum mismatch for {subject}")
            raw = parquet.read_table(path).to_pylist()
            selected, reasons = select_rows(subject, raw, info["review_by_row"], limit, seen)
            for index, question, choices, answer in selected:
                options = "\n".join(f"{label}. {value}" for label, value in zip("ABCD", choices))
                bank.append({
                    "sample_id": f"mmlu-{subject}-test-{index:04d}",
                    "discipline": discipline,
                    "prompt": f"{question}\n{options}\nReturn only the answer letter (A, B, C, or D).",
                    "expected_answer": "ABCD"[answer],
                    "metadata": {"scorer": "choice_exact_match", "subject": subject,
                                 "redux_review": info["review_by_row"].get(str(index), "not_annotated"), "source_dataset": {
                        "name": "MMLU", "repository": source["repository"], "revision": source["revision"],
                        "split": "test", "subject": subject, "source_file": info["path"], "source_row": index,
                        "license": source["license"],
                    }},
                })
            audit[subject] = {"source_count": len(raw), "selected": len(selected), "excluded": reasons}
        (output / f"{discipline}.json").write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(audit, sort_keys=True))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, default=RELEASE)
    args = parser.parse_args()
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    build(args.cache_dir, args.output_dir)
