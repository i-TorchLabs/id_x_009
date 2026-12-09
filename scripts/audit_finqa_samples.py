"""Offline screening of FinQA; quarantine uncertain records without deleting sources."""
import argparse
import copy
import hashlib
import json
import math
import re
from collections import Counter
from decimal import Decimal
from pathlib import Path
from statistics import mean


def table_values(label, context):
    matches = [
        row for block in context for row in block.get("table", [])
        if row and str(row[0]).strip().casefold() == label.strip().casefold()
    ]
    if len(matches) != 1:
        raise ValueError("ambiguous_table_row")
    return [float(str(cell).strip().replace("$", "").replace(",", "")) for cell in matches[0][1:]]


def execute(program, context=()):
    values = []
    operations = re.findall(r'(\w+)\(([^()]*)\)', program)
    if not operations or re.sub(r'\w+\([^()]*\)|[\s,]', '', program):
        raise ValueError('invalid_program')
    for op, arguments in operations:
        if op in {"table_average", "table_max"}:
            label, _, selection = arguments.rpartition(",")
            if selection.strip() != "none":
                raise ValueError("table_program_needs_review")
            cells = table_values(label, context)
            if not cells or not all(math.isfinite(cell) for cell in cells):
                raise ValueError("invalid_table_values")
            values.append(mean(cells) if op == "table_average" else max(cells))
            continue
        args = []
        for token in arguments.split(','):
            token = token.strip()
            if token.startswith('#'):
                args.append(values[int(token[1:])])
            else:
                number = token.removeprefix("const_").replace(",", "")
                args.append(float(number[:-1]) / 100 if number.endswith("%") else float(number))
        if len(args) != 2:
            raise ValueError('invalid_arguments')
        a, b = args
        if op == 'add': value = a + b
        elif op == 'subtract': value = a - b
        elif op == 'multiply': value = a * b
        elif op == 'divide': value = a / b
        elif op == 'exp': value = a ** b
        else: raise ValueError('unsupported_operation')
        if not math.isfinite(value):
            raise ValueError('nonfinite_program_result')
        values.append(value)
    return values[-1]


def screen(records):
    valid, review, audit = [], [], []
    seen = set()
    for original in records:
        row = copy.deepcopy(original)
        reasons = []
        sid = row.get('sample_id', '')
        if not sid or sid in seen: reasons.append('missing_or_duplicate_id')
        seen.add(sid)
        model_input = row.get('model_input', {})
        if not model_input.get('prompt') or not model_input.get('context'):
            reasons.append('missing_question_or_context')
        gold = row.get('gold_reference', {})
        answer = str(gold.get('official_answer', '')).strip()
        computed = None
        try:
            expected = float(answer.replace('%', '').replace(',', ''))
            precision = Decimal(answer.replace('%', '').replace(',', '')).as_tuple().exponent
            tolerance = 0.5 * 10 ** precision
            program = gold.get("gold_program", "")
            computed = execute(program, model_input.get("context", []))
            # FinQA sometimes expresses the final percentage scaling in the program.
            already_scaled = re.search(r"multiply\(#\d+,\s*const_100\)\s*$", program)
            compared = computed * 100 if "%" in answer and not already_scaled else computed
            if not math.isfinite(expected) or abs(compared - expected) > tolerance + 1e-8:
                reasons.append('program_answer_disagreement')
            else:
                gold['independently_recalculated_answer'] = str(compared)
                gold['absolute_tolerance'] = tolerance
        except (ValueError, IndexError, ZeroDivisionError, OverflowError) as exc:
            reasons.append(str(exc) if isinstance(exc, ValueError) else type(exc).__name__)
        row.setdefault('task', {})['calculation_rule'] = ''
        row['platform_ingestion'] = {'eligible_for_external_eval': not reasons}
        row['sample_status'] = 'OFFLINE_CHECKED' if not reasons else 'REVIEW_REQUIRED'
        audit.append({'sample_id': sid, 'status': row['sample_status'], 'reasons': reasons,
                      'program_value': computed, 'official_answer': answer})
        (review if reasons else valid).append(row)
    return valid, review, audit


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--output-dir', type=Path, required=True)
    args = parser.parse_args()
    records = json.loads(args.input.read_text())
    valid, review, audit = screen(records)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    summary = {'source_sha256': hashlib.sha256(args.input.read_bytes()).hexdigest(),
               'total': len(records), 'offline_valid': len(valid), 'quarantined': len(review),
               'reason_counts': dict(Counter(reason for r in audit for reason in r['reasons'])),
               'scope': 'Offline structure and gold arithmetic only; evidence fidelity, domain labels and live execution pending.'}
    for name, data in [('valid.json', valid), ('review.json', review), ('audit.json', audit), ('summary.json', summary)]:
        path = args.output_dir / name
        with path.open('x', encoding='utf-8') as handle:
            json.dump(data, handle, ensure_ascii=False, indent=2, allow_nan=False)
            handle.write('\n')
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == '__main__':
    main()
