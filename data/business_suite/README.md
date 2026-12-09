# 商科五学科评测集

在平台的数据集列表搜索 `business-suite-`，每个名称对应一份可独立创建任务的英文百题快照。模型比较应使用相同的快照和评分版本。

| 文件 | 题目构成 | 评分 |
| --- | --- | --- |
| finance.json | FinQA test 50 题、TAT-QA dev 50 题。覆盖真实报表中的取数、比较和计算。 | 按原答案精度和样本容差进行数值匹配 |
| economics.json | MMLU 高中微观经济学 34 题、高中宏观经济学 33 题、计量经济学 33 题 | A–D 单选 |
| accounting.json | MMLU 专业会计 100 题 | A–D 单选 |
| marketing.json | MMLU 市场营销 100 题 | A–D 单选 |
| management.json | MMLU 管理学 100 题 | A–D 单选 |

每条记录提供 `sample_id`、`discipline`、`prompt`、`expected_answer` 和 `metadata`。模型只接收题面。评分器和来源位于元数据中，题目可追溯到上游版本、分割及行号或原始题号。金融题的官方推导用于离线核验。五份 JSON 生成五个以内容哈希标识的数据库快照。题目在本套内去重，和以前版本可有重合；统计新增覆盖面时应按源题去重。

## 选择题质量与来源

选用 Hendrycks 等人发布的 MMLU，题面与官方标签取自 CAIS 托管的固定 test 版本。转换器统一选项排版和答题指令，筛查无效字段、重复题干、重复选项和可识别的外部图表引用。[MMLU 数据卡](https://huggingface.co/datasets/cais/mmlu) · [上游 MIT 许可证](../economics/mmlu_test_60/LICENSE)

采用 Gema 等人发布的 MMLU-Redux 2.0 人工复核标注，按归一化后的题干、四个有序选项及答案交叉核对。已标有问题的题目排除，优先选择匹配的 `ok` 题。以下数字是上游复核覆盖数。

| 学科 | 匹配 ok | 仅按 MMLU 答案及结构校验 |
| --- | ---: | ---: |
| 经济学 | 100 | 0 |
| 会计学 | 92 | 8 |
| 市场营销学 | 95 | 5 |
| 管理学 | 99 | 1 |

复核状态存于每题的 `metadata.redux_review`。从上游提取的行号映射、输入 SHA-256 及版本在 [MMLU 来源清单](mmlu_sources.json) 中。复核标注适用 CC BY 4.0。[MMLU-Redux 2.0 数据卡](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0) · [标注研究](https://aclanthology.org/2025.naacl-long.262/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

金融题的筛选、计算单位、适用范围、许可与生成命令见[金融来源说明](FINANCE_SOURCES.md)。这五组成绩适用于本平台的选题及评分口径，公开测试题可能已进入模型训练语料。

## 复现与部署

从插件根目录运行。重建 MMLU 输入需要 Python 的 pyarrow；只从已有 JSON 生成导入 SQL 时仅使用标准库。

```sh
python scripts/build_mmlu_business_suite.py --cache-dir /tmp/id009-mmlu-cache
python scripts/build_business_suite.py
python scripts/build_business_suite.py --check
```

新库初始化自动执行 `ops/init/12_business_suite.sql`。已有库可通过已配置的本地 psql 连接使用 `-v ON_ERROR_STOP=1 -f ops/init/12_business_suite.sql` 执行。同一快照重复导入会核对已存题目，内容冲突时整个事务回滚。旧任务仍关联各自的原快照。
