# FinQA official test snapshot

This directory contains the 100-sample FinQA snapshot used by the real
FinanceBench-compatible evaluation path.

The snapshot is derived from the public FinQA repository at the pinned commit
`0f16e2867befa6840783e58be38c9efb9229d742` and is distributed under the MIT
license. The conversion keeps the official answer and calculation program in
`gold_reference`. The runner sends only `model_input` to the model.

Use `manifest.json` to verify the source revision, sample count and SHA256
digest before running an evaluation.

Validate the snapshot from the repository root with:

```bash
python x_models/id_x_009/scripts/validate_finqa_snapshot.py
```

## 2026-12-09 金融评测快照

平台数据集名称为 `finqa-reviewed-test-100`，快照标识为 `finqa-reviewed-20261209`。原始 100 道题中，89 道的官方答案与程序重算结果在答案精度范围内一致。11 道不一致的题进入隔离名单，按同一官方测试集顺序补入 11 道通过相同检查的题。候选中的排除原因、补入题号和最终顺序见 [清单](reviewed_20261209/manifest.json)。算术一致性属于离线核验，证据与题意仍可由专家复核。

新库初始化自动运行 `ops/init/11_dataset_finqa_reviewed.sql`。已有开发库可单独使用连接到目标数据库的 psql 执行该文件，并设置 `-v ON_ERROR_STOP=1`。导入事务创建独立快照，重复导入会校验现有逐题内容。需要回退评测时，在新任务中选择原快照，历史报告继续关联原任务。

在插件目录运行以下命令复核本地发布文件。若需重建金融 SQL，可使用源码仓库 czyssrs/FinQA 的提交 `0f16e2867befa6840783e58be38c9efb9229d742` 中的 `dataset/test.json`。生成器会校验 SHA-256 并在提示中仅放入题目与报表证据。

```sh
python scripts/check_dataset_releases.py
python scripts/build_reviewed_finqa.py /path/to/dataset/test.json --check
```
