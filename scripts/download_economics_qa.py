"""Download only the three MMLU economics test subsets from the CAIS release."""
import argparse
import csv
import hashlib
import io
import json
import tempfile
import urllib.request
from pathlib import Path

from prepare_economics_qa import SUBJECTS, convert

REPOSITORY = 'https://huggingface.co/datasets/cais/mmlu'
REVISION = 'c30699e8356da336a370243923dbaf21066bb9fe'


def download(url):
    with urllib.request.urlopen(url, timeout=90) as response:
        return response.read()


def main():
    import pandas as pd
    parser = argparse.ArgumentParser()
    parser.add_argument('--output-dir', type=Path, required=True)
    args = parser.parse_args()
    if args.output_dir.exists():
        raise SystemExit('Output directory already exists; choose a new directory to preserve existing files.')
    provenance = []
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for subject in SUBJECTS:
            listing = json.loads(download(f'https://huggingface.co/api/datasets/cais/mmlu/tree/{REVISION}/{subject}'))
            files = [item for item in listing if Path(item['path']).name.startswith('test-') and item['path'].endswith('.parquet')]
            if not files:
                raise ValueError(f'No test parquet found: {subject}')
            rows = []
            for item in sorted(files, key=lambda item: item['path']):
                url = f'{REPOSITORY}/resolve/{REVISION}/{item["path"]}'
                raw = download(url)
                if len(raw) != item['size']:
                    raise ValueError(f'Incomplete download: {subject}')
                frame = pd.read_parquet(io.BytesIO(raw))
                for record in frame.to_dict('records'):
                    choices = list(record['choices'])
                    answer = int(record['answer'])
                    if len(choices) != 4 or answer not in range(4):
                        raise ValueError(f'Invalid choices or label: {subject}')
                    rows.append([record['question'], *choices, 'ABCD'[answer]])
                provenance.append({'url': url, 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
            if len(rows) < 20:
                raise ValueError(f'Need at least 20 questions: {subject}')
            with (root / f'{subject}_test.csv').open('w', encoding='utf-8', newline='') as handle:
                csv.writer(handle).writerows(rows)
        result = convert(root, REVISION, 20)
    for sample in result['samples']:
        sample['source_dataset']['repository'] = REPOSITORY
        sample['source_dataset']['original_repository'] = 'https://github.com/hendrycks/test'
    result['download_provenance'] = provenance
    result['source_revision'] = REVISION
    result['license_url'] = 'https://github.com/hendrycks/test/blob/master/LICENSE'
    # Preserve the complete upstream dataset card, including license declaration.
    card = download(f'{REPOSITORY}/resolve/{REVISION}/README.md')
    license_text = download('https://raw.githubusercontent.com/hendrycks/test/master/LICENSE')
    if b'MIT License' not in license_text:
        raise ValueError('Expected MIT license declaration missing in upstream license')
    args.output_dir.mkdir(parents=True)
    (args.output_dir / 'UPSTREAM_DATASET_CARD.md').write_bytes(card)
    (args.output_dir / 'LICENSE').write_bytes(license_text)
    with (args.output_dir / 'candidates.json').open('x', encoding='utf-8') as handle:
        json.dump(result, handle, ensure_ascii=False, indent=2)
        handle.write('\n')
    print(json.dumps({'prepared': len(result['samples']), 'subjects': list(SUBJECTS), 'revision': REVISION}))


if __name__ == '__main__':
    main()
