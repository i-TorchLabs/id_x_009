"""Generate transactional PostgreSQL staging SQL, never connect to a database.

This staging table is explicit because this checkout has no canonical QA sample
ORM table. Platform ingestion must map these rows to the deployment schema.
"""
import argparse
import hashlib
import json
from pathlib import Path


def sql_literal(value):
    return "'" + value.replace("'", "''") + "'"


def export_sql(samples, dataset):
    statements = ['BEGIN;', '''CREATE TABLE IF NOT EXISTS qa_sample_staging (
    dataset_snapshot TEXT NOT NULL,
    sample_id TEXT NOT NULL,
    payload JSONB NOT NULL,
    payload_sha256 TEXT NOT NULL,
    PRIMARY KEY (dataset_snapshot, sample_id)
);''']
    for row in samples:
        payload = json.dumps(row, ensure_ascii=False, sort_keys=True, allow_nan=False)
        digest = hashlib.sha256(payload.encode()).hexdigest()
        values = ', '.join(map(sql_literal, [dataset, row['sample_id'], payload, digest]))
        statements.append('INSERT INTO qa_sample_staging (dataset_snapshot, sample_id, payload, payload_sha256) VALUES ('
                          + values + ') ON CONFLICT (dataset_snapshot, sample_id) DO NOTHING;')
    return '\n'.join(statements + ['COMMIT;', ''])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--snapshot', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    payload = json.loads(args.input.read_text())
    rows = payload if isinstance(payload, list) else payload['samples']
    if not rows or len({r['sample_id'] for r in rows}) != len(rows):
        raise ValueError('Samples must be nonempty with unique IDs')
    with args.output.open('x', encoding='utf-8') as handle:
        handle.write(export_sql(rows, args.snapshot))
    print(json.dumps({'exported': len(rows), 'table': 'qa_sample_staging'}))


if __name__ == '__main__':
    main()
