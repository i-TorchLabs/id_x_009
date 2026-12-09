"""Offline regression checks for the SQL shipped to PostgreSQL's init directory."""
import json
import re
import sqlite3
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def choice_rows(path):
    text = path.read_text()
    values = text.split("FROM destination CROSS JOIN (VALUES\n", 1)[1].split("\n) AS v(", 1)[0]
    with sqlite3.connect(":memory:") as db:
        return db.execute("VALUES " + values).fetchall()


def check_choice(subjects, init_name, snapshot):
    rows = choice_rows(ROOT / "ops/init" / init_name)
    assert rows == choice_rows(snapshot / "import.sql"), "Package and initialisation rows differ"
    assert len({row[0] for row in rows}) == len(rows)
    assert len({row[1] for row in rows}) == len(rows)
    assert [row[4] for row in rows] == list(range(len(rows)))
    counts = Counter()
    for sid, prompt, answer, metadata, _ in rows:
        subject = sid.split("-")[1]
        counts[subject] += 1
        options = re.findall(r"^([ABCD])\.\s*(.+)$", prompt, re.M)
        assert [key for key, _ in options] == list("ABCD"), sid
        assert len({value.strip().casefold() for _, value in options}) == 4, sid
        assert answer in ("A", "B", "C", "D"), sid
        assert json.loads(metadata)["source_dataset"]["split"] == "test", sid
    assert counts == {subject: 20 for subject in subjects}, counts
    if (snapshot / "candidates.json").exists():
        samples = json.loads((snapshot / "candidates.json").read_text())["samples"]
        assert [(r[0], r[1], r[2]) for r in rows] == [
            (s["sample_id"], s["model_input"]["prompt"], s["gold_reference"]["answer"]) for s in samples
        ]


def main():
    check_choice(["professional_accounting"], "09_dataset_accounting.sql",
                 ROOT / "data/accounting/mmlu_accounting_test_20")
    check_choice(["econometrics", "high_school_microeconomics", "high_school_macroeconomics"],
                 "10_dataset_economics.sql", ROOT / "data/economics/mmlu_test_60")
    manifest = json.loads((ROOT / "data/finqa/reviewed_20261209/manifest.json").read_text())
    baseline = {s["sample_id"] for s in json.loads((ROOT / "data/finqa/finqa_test_100.json").read_text())}
    released = set(manifest["sample_ids"])
    assert len(released) == len(manifest["sample_ids"]) == 100
    assert len(released & baseline) == 89
    assert released - baseline == set(manifest["added"])
    assert not released.intersection(r["sample_id"] for r in manifest["excluded"])
    previous = choice_rows(ROOT / "data/finqa/screened_20261206/import.sql")
    release_sql = (ROOT / "ops/init/11_dataset_finqa_reviewed.sql").read_text()
    values = release_sql.split("INSERT INTO finqa_release_rows VALUES\n", 1)[1].split(";\nDO $release$", 1)[0]
    with sqlite3.connect(":memory:") as db:
        current = {r[0]: r for r in db.execute("VALUES " + values)}
    assert set(current) == released
    assert {row[0] for row in previous} == released & baseline
    assert baseline - released == baseline.intersection(r["sample_id"] for r in manifest["excluded"])
    for sid, prompt, answer, metadata, _ in previous:
        _, new_prompt, new_answer, new_metadata, _ = current[sid]
        assert new_prompt == prompt, sid
        old, new = json.loads(metadata), json.loads(new_metadata)
        for key in ("source_dataset", "scorer", "absolute_tolerance", "unit"):
            assert old[key] == new[key], sid
        assert abs(float(new_answer.replace("%", "").replace(",", "")) - float(answer)) <= old["absolute_tolerance"] + 1e-8, sid
    print("FinQA 89 retained + 11 replacements, economics 60, accounting 20")


if __name__ == "__main__":
    main()
