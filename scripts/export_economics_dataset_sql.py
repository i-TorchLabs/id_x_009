"""Export the MMLU candidate snapshot for local PostgreSQL import."""
import argparse
import json
from pathlib import Path

from audit_finqa_samples import screen
from export_qa_staging_sql import sql_literal
from prepare_economics_qa import SUBJECTS

DATA = Path(__file__).resolve().parents[1] / "data/economics/mmlu_test_60/candidates.json"
SNAPSHOT = "mmlu-economics-test-60-c30699e8"


def economics_values():
    rows = json.loads(DATA.read_text(encoding="utf-8"))["samples"]
    ids = {row["sample_id"] for row in rows}
    if len(rows) != 60 or len(ids) != 60 or any(
        sum(row["subject"] == subject for row in rows) != 20 for subject in SUBJECTS
    ):
        raise ValueError("Expected 60 unique samples across the three subjects")

    values = []
    for index, row in enumerate(rows):
        answer = row["gold_reference"]["answer"]
        prompt = row["model_input"]["prompt"]
        if answer not in {"A", "B", "C", "D"} or not prompt.strip():
            raise ValueError(f"Invalid economics sample: {row['sample_id']}")
        metadata = {key: row[key] for key in ("subject", "source_dataset", "review_status")}
        metadata["scorer"] = "choice_exact_match"
        fields = [row["sample_id"], prompt, answer, json.dumps(metadata, ensure_ascii=False)]
        quoted = ", ".join(map(sql_literal, fields))
        values.append(f"({quoted}, {index})")

    return values


def finqa_values():
    source = DATA.parents[2] / "finqa/finqa_test_100.json"
    valid, _, _ = screen(json.loads(source.read_text(encoding="utf-8")))
    values = []
    for index, row in enumerate(valid):
        gold = row["gold_reference"]
        model_input = row["model_input"]
        evidence = [
            block["text"] for block in model_input["context"] if block.get("text")
        ]
        prompt = "\n\n".join([model_input["prompt"], *evidence])
        metadata = {
            "scorer": "finqa_numeric",
            "absolute_tolerance": gold["absolute_tolerance"],
            "unit": gold["unit_note"],
            "source_dataset": row["source_dataset"],
            "review_status": row["sample_status"],
        }
        fields = [row["sample_id"], prompt, gold["independently_recalculated_answer"],
                  json.dumps(metadata, ensure_ascii=False)]
        values.append(f"({', '.join(map(sql_literal, fields))}, {index})")
    return values


def main():
    parser = argparse.ArgumentParser(description="Export QA candidates into the platform sample tables")
    parser.add_argument("--dataset", choices=("economics", "finqa"), default="economics")
    args = parser.parse_args()
    if args.dataset == "finqa":
        values = finqa_values()
        name = "finqa-offline-screened-89"
        version = "screened-20261206"
        snapshot = "finqa-test-screened-20261206"
        description = "FinQA candidates screened offline; evidence and live execution pending"
    else:
        values = economics_values()
        name = "mmlu-economics-test-60"
        version = "mmlu-test-60"
        snapshot = SNAPSHOT
        description = "MMLU economics candidates: microeconomics, macroeconomics, econometrics"
    if not values:
        raise ValueError("Cannot export an empty dataset")
    snapshot = sql_literal(snapshot)
    print(f"""BEGIN;
SET LOCAL standard_conforming_strings = on;
LOCK TABLE datasets IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO datasets (name, version, snapshot, domain, sample_count, description)
SELECT {sql_literal(name)}, {sql_literal(version)}, {snapshot}, 'business', {len(values)},
       {sql_literal(description)}
WHERE NOT EXISTS (SELECT 1 FROM datasets WHERE snapshot = {snapshot});
WITH destination AS (
    SELECT (SELECT id FROM datasets WHERE snapshot = {snapshot}) AS id
)
INSERT INTO dataset_samples
    (dataset_id, sample_id, domain, prompt, expected_answer, metadata_json, sort_order)
SELECT destination.id, v.sample_id, 'business', v.prompt, v.answer, v.metadata, v.position
FROM destination CROSS JOIN (VALUES
{",\n".join(values)}
) AS v(sample_id, prompt, answer, metadata, position)
ON CONFLICT (dataset_id, sample_id) DO NOTHING;
UPDATE datasets SET domain = 'business', sample_count = (
    SELECT count(*) FROM dataset_samples WHERE dataset_id = datasets.id
) WHERE snapshot = {snapshot};
COMMIT;""")


if __name__ == "__main__":
    main()
