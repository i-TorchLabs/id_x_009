# 金融学题集来源

此版本含 100 道英文金融报表数值推理题。两部分各占 50 题，适合比较模型理解报表与计算的能力。金融法规、资产定价理论和交易策略仍需其他题型覆盖。

- **FinQA**，Chen 等人（EMNLP 2021）。从项目先前核验的 100 道 test 题中按原顺序每隔一题选择一题，保留原证据、题号与容差。源文件为 [固定提交的 test.json](https://github.com/czyssrs/FinQA/blob/0f16e2867befa6840783e58be38c9efb9229d742/dataset/test.json)，沿用[上游 MIT 许可证](../finqa/LICENSE)。
- **TAT-QA**，Fengbin Zhu、Wenqiang Lei、Youcheng Huang、Chao Wang、Shuo Zhang、Jiancheng Lv、Fuli Feng、Tat-Seng Chua（ACL 2021）。从公开 dev 集选择 50 道 arithmetic 题，按表格 ID 排序，每份报表最多取一道。筛选要求官方推导能用四则运算重算且与标注答案误差不超过 0.005001。将原始表格与段落整理为文本，在题末补上作答单位及数值输出要求。保留官方答案与题号，未将推导写入模型输入。按项目自己的数值评分器计分。[官方数据与许可声明](https://nextplusplus.github.io/TAT-QA/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [固定提交的 dev 文件](https://github.com/NExTplusplus/TAT-QA/blob/870accc41953dcde885aabeb963d94aabdc0fbc3/dataset_raw/tatqa_dataset_dev.json)。

上游输入文件的 SHA-256 分别为 FinQA test `831dbfb2e785dbc227f895ce3f24046433467aec67b09db2bd6ac7692a8a30dc` 和 TAT-QA dev `8da095a819af6db3c14877c6df2d4d29960e41d1a63dd1fa853507bd2a616af5`。

本次也核对了 FinEval 中文金融知识题。其官方数据卡标明 CC BY-NC-SA 4.0，test 标签须提交预测后获得评估结果；本版保留可随平台分发并能本地逐题核分的 FinQA 与 TAT-QA 组合。[FinEval 官方数据卡](https://huggingface.co/datasets/SUFE-AIFLM-Lab/FinEval)
