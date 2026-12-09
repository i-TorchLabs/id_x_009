"""Build the finance discipline from pinned FinQA test and TAT-QA development files."""
import argparse
import ast
import hashlib
import json
import operator
from pathlib import Path

from build_reviewed_finqa import ROOT, select

TAT_REV = "870accc41953dcde885aabeb963d94aabdc0fbc3"
TAT_SHA = "8da095a819af6db3c14877c6df2d4d29960e41d1a63dd1fa853507bd2a616af5"
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def arithmetic(node):
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return node.value
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        return -arithmetic(node.operand)
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        return OPS[type(node.op)](arithmetic(node.left), arithmetic(node.right))
    raise ValueError("Unsupported derivation")


def record(sid, prompt, answer, unit, tolerance, source):
    return {"sample_id": sid, "discipline": "finance", "prompt": prompt, "expected_answer": str(answer),
            "metadata": {"scorer": "finqa_numeric", "absolute_tolerance": tolerance, "unit": unit,
                         "source_dataset": source}}


def from_tat(raw):
    if hashlib.sha256(raw).hexdigest() != TAT_SHA:
        raise ValueError("Unexpected TAT-QA file checksum")
    records = []
    seen = set()
    for block in sorted(json.loads(raw), key=lambda b: b["table"]["uid"]):
        table = "\n".join(" | ".join(row) for row in block["table"]["table"])
        paragraphs = "\n\n".join(p["text"] for p in sorted(block["paragraphs"], key=lambda p: p["order"]))
        for q in block["questions"]:
            if q["answer_type"] != "arithmetic" or type(q["answer"]) not in (int, float):
                continue
            question = q["question"].strip()
            if question.casefold() in seen:
                continue
            try:
                result = arithmetic(ast.parse(q["derivation"].replace(",", "").strip(), mode="eval").body)
            except (ValueError, SyntaxError, ZeroDivisionError):
                continue
            # Require agreement to 0.01 in the official answer's published unit.
            if abs(result - q["answer"]) > 0.005001:
                continue
            unit = q["scale"] or "unscaled"
            instruction = "Use the units given in the question." if unit == "unscaled" else f"Express your answer in {unit}."
            prompt = f"{table}\n\n{paragraphs}\n\n{question}\n{instruction} Return the final number only."
            source = {"name": "TAT-QA", "split": "dev", "revision": TAT_REV, "original_id": q["uid"],
                      "table_id": block["table"]["uid"], "license": "CC-BY-4.0",
                      "url": "https://nextplusplus.github.io/TAT-QA/"}
            records.append(record("tatqa-dev-" + q["uid"], prompt, q["answer"], unit, 0.005, source))
            seen.add(question.casefold())
            break
        if len(records) == 50:
            return records
    raise ValueError("Insufficient validated distinct TAT-QA contexts")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("finqa_test", type=Path)
    parser.add_argument("tatqa_dev", type=Path)
    args = parser.parse_args()
    retained, _, _ = select(args.finqa_test.read_bytes())
    rows = []
    for s in retained[::2]:
        gold = s["gold_reference"]
        inp = s["model_input"]
        prompt = inp["prompt"] + "\n\n" + "\n\n".join(block["text"] for block in inp["context"])
        rows.append(record(s["sample_id"], prompt, gold["official_answer"], gold["unit_note"],
                           gold["absolute_tolerance"], s["source_dataset"]))
    rows.extend(from_tat(args.tatqa_dev.read_bytes()))
    if len(rows) != 100 or len({r["prompt"] for r in rows}) != 100:
        raise ValueError("Incomplete or duplicate finance release")
    (ROOT / "data/business_suite/finance.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
