"""Convert local MMLU test CSVs to an auditable economics candidate bank."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

SUBJECTS = ('high_school_microeconomics', 'high_school_macroeconomics', 'econometrics')


def convert(input_dir, revision, limit):
    records = []
    sources = {}
    for subject in SUBJECTS:
        path = input_dir / f'{subject}_test.csv'
        sources[path.name] = hashlib.sha256(path.read_bytes()).hexdigest()
        with path.open(newline='', encoding='utf-8') as handle:
            for index, row in enumerate(csv.reader(handle)):
                if len(row) != 6 or row[5].strip() not in 'ABCD' or len(row[5].strip()) != 1:
                    raise ValueError(f'Invalid CSV record: {subject}:{index}')
                if not all(cell.strip() for cell in row):
                    raise ValueError(f'Empty CSV field: {subject}:{index}')
                if index >= limit:
                    continue
                records.append({
                    'sample_id': f'mmlu-{subject}-test-{index:04d}',
                    'source_dataset': {'name': 'MMLU', 'repository': 'https://github.com/hendrycks/test',
                                       'revision': revision, 'split': 'test', 'license': 'MIT',
                                       'source_file': path.name, 'source_row': index},
                    'subject': subject,
                    'domain': 'economics',
                    'model_input': {'prompt': row[0] + '\n' + '\n'.join(
                        f'{label}. {choice}' for label, choice in zip('ABCD', row[1:5]))
                        + '\nReturn only the answer letter (A, B, C, or D).'},
                    'gold_reference': {'answer': row[5].strip(), 'scorer': 'choice_exact_match'},
                    'review_status': 'upstream_label_pending_local_expert_review',
                })
    return {'source_hashes': sources, 'samples': records}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input-dir', type=Path, required=True)
    parser.add_argument('--source-revision', required=True)
    parser.add_argument('--per-subject', type=int, default=20)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.per_subject < 1: parser.error('--per-subject must be positive')
    result = convert(args.input_dir, args.source_revision, args.per_subject)
    with args.output.open('x', encoding='utf-8') as handle:
        json.dump(result, handle, ensure_ascii=False, indent=2)
    print(json.dumps({'prepared': len(result['samples']), 'subjects': list(SUBJECTS)}))


if __name__ == '__main__':
    main()
