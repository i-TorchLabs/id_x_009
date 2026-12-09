from typing import List, Optional

import strawberry


@strawberry.type
class HealthType:
    status: str = strawberry.field(description="状态")
    service: str = strawberry.field(description="服务名称")




@strawberry.input
class LoginInput:
    email: str = strawberry.field(description="邮箱")
    password: str = strawberry.field(description="密码")


@strawberry.input
class RegisterInput:
    email: str = strawberry.field(description="邮箱")
    password: str = strawberry.field(description="密码")
    confirm_password: str = strawberry.field(description="确认密码")
    phone: Optional[str] = strawberry.field(default=None, description="电话号码")


@strawberry.input
class ForgotPasswordInput:
    email: str = strawberry.field(description="邮箱")


@strawberry.type
class UserInfoType:
    id: int = strawberry.field(description="用户ID")
    email: str = strawberry.field(description="邮箱")
    phone: Optional[str] = strawberry.field(default=None, description="电话号码")
    created_at: Optional[str] = strawberry.field(default=None, description="创建时间")


@strawberry.type
class AuthResponseType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    token: Optional[str] = strawberry.field(default=None, description="认证令牌")
    expires_at: Optional[str] = strawberry.field(
        default=None, description="令牌过期时间（ISO格式）"
    )
    user: Optional[UserInfoType] = strawberry.field(default=None, description="用户信息")


@strawberry.type
class ForgotPasswordResponseType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    reset_token: Optional[str] = strawberry.field(
        default=None,
        description="已废弃：客户端不再返回重置令牌，保留字段仅为 API 兼容",
    )




@strawberry.type
class ModelType:
    id: int = strawberry.field(description="模型ID")
    name: str = strawberry.field(description="模型名称")
    vendor: str = strawberry.field(description="厂商")
    series: str = strawberry.field(description="模型系列")
    base_url: str = strawberry.field(description="OpenAI 兼容网关 Base URL")
    api_key_masked: str = strawberry.field(description="API Key 脱敏展示")
    model_name: str = strawberry.field(description="上游调用使用的 Model-Name")
    access_type: str = strawberry.field(description="接入方式：selfhost/api/opensource")
    backend: str = strawberry.field(description="推理后端：vllm/trtllm/tgi/api")
    params_b: Optional[float] = strawberry.field(
        default=None, description="参数量（B，商用 API 为空）"
    )
    context_length: Optional[int] = strawberry.field(
        default=None, description="上下文长度（tokens）"
    )
    input_price_per_1m: Optional[float] = strawberry.field(
        default=None, description="输入价格（USD/1M tokens）"
    )
    output_price_per_1m: Optional[float] = strawberry.field(
        default=None, description="输出价格（USD/1M tokens）"
    )
    created_at: Optional[str] = strawberry.field(default=None, description="注册时间")


@strawberry.input
class RegisterModelInput:
    name: str = strawberry.field(description="模型名称")
    vendor: str = strawberry.field(description="厂商")
    series: str = strawberry.field(description="模型系列")
    base_url: str = strawberry.field(description="OpenAI 兼容网关 Base URL")
    api_key: str = strawberry.field(description="调用网关的 API Key")
    model_name: str = strawberry.field(description="上游 Chat Completions 的 model 字段")
    input_price_per_1m: Optional[float] = strawberry.field(
        default=None, description="输入价格（USD/1M tokens）"
    )
    output_price_per_1m: Optional[float] = strawberry.field(
        default=None, description="输出价格（USD/1M tokens）"
    )
    access_type: str = strawberry.field(
        default="api", description="接入方式：selfhost/api/opensource"
    )
    backend: str = strawberry.field(
        default="api", description="推理后端：vllm/trtllm/tgi/api"
    )
    params_b: Optional[float] = strawberry.field(default=None, description="参数量（B）")
    context_length: Optional[int] = strawberry.field(
        default=None, description="上下文长度（tokens）"
    )


@strawberry.input
class UpdateModelInput:
    model_id: int = strawberry.field(description="待更新的模型 ID")
    name: str = strawberry.field(description="模型名称")
    vendor: str = strawberry.field(description="厂商")
    series: str = strawberry.field(description="模型系列")
    base_url: str = strawberry.field(description="OpenAI 兼容网关 Base URL")
    api_key: Optional[str] = strawberry.field(
        default=None,
        description="调用网关的 API Key；留空表示不修改现有密钥",
    )
    model_name: str = strawberry.field(description="上游 Chat Completions 的 model 字段")
    input_price_per_1m: Optional[float] = strawberry.field(
        default=None, description="输入价格（USD/1M tokens）"
    )
    output_price_per_1m: Optional[float] = strawberry.field(
        default=None, description="输出价格（USD/1M tokens）"
    )
    access_type: str = strawberry.field(
        default="api", description="接入方式：selfhost/api/opensource"
    )
    backend: str = strawberry.field(
        default="api", description="推理后端：vllm/trtllm/tgi/api"
    )
    params_b: Optional[float] = strawberry.field(default=None, description="参数量（B）")
    context_length: Optional[int] = strawberry.field(
        default=None, description="上下文长度（tokens）"
    )


@strawberry.type
class RegisterModelResultType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    model: Optional[ModelType] = strawberry.field(default=None, description="注册的模型")




@strawberry.type
class DatasetTagsType:
    target: List[str] = strawberry.field(default_factory=list, description="评测对象")
    subject: List[str] = strawberry.field(default_factory=list, description="学科领域")
    core: List[str] = strawberry.field(default_factory=list, description="核心领域")
    source: List[str] = strawberry.field(default_factory=list, description="来源")


@strawberry.input
class DatasetFilterInput:
    domain_key: Optional[str] = strawberry.field(default=None, description="能力域键过滤")
    target: Optional[List[str]] = strawberry.field(default=None, description="评测对象（维内 OR）")
    subject: Optional[List[str]] = strawberry.field(default=None, description="学科领域（维内 OR）")
    core: Optional[List[str]] = strawberry.field(default=None, description="核心领域（维内 OR）")
    source: Optional[List[str]] = strawberry.field(default=None, description="来源（维内 OR）")
    query: Optional[str] = strawberry.field(default=None, description="名称/描述关键字")


@strawberry.type
class DatasetType:
    id: int = strawberry.field(description="数据集ID")
    name: str = strawberry.field(description="数据集名称")
    version: str = strawberry.field(description="版本号")
    snapshot: str = strawberry.field(description="版本快照标识")
    domain: str = strawberry.field(description="能力域展示名")
    domain_key: Optional[str] = strawberry.field(default=None, description="能力域键")
    tags: DatasetTagsType = strawberry.field(
        default_factory=DatasetTagsType, description="四维标签"
    )
    sample_count: Optional[int] = strawberry.field(default=None, description="样本数量")
    description: Optional[str] = strawberry.field(default=None, description="数据集描述")
    view_count: int = strawberry.field(default=0, description="浏览次数")
    created_at: Optional[str] = strawberry.field(default=None, description="创建时间")
    updated_at: Optional[str] = strawberry.field(default=None, description="更新时间")
    is_new: bool = strawberry.field(default=False, description="当日是否有更新（New）")


@strawberry.type
class DatasetViewResultType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    view_count: int = strawberry.field(default=0, description="更新后的浏览次数")
    dataset: Optional[DatasetType] = strawberry.field(default=None, description="数据集")


@strawberry.type
class EvalTaskType:
    id: int = strawberry.field(description="任务ID")
    task_uid: str = strawberry.field(description="任务外部标识")
    name: str = strawberry.field(description="任务名称")
    model_id: int = strawberry.field(description="评测模型ID")
    model_name: str = strawberry.field(default="", description="模型名称（联表）")
    model_vendor: str = strawberry.field(default="", description="模型厂商（联表）")
    dataset_ids: List[int] = strawberry.field(
        default_factory=list, description="数据集 ID 列表"
    )
    backend: str = strawberry.field(description="推理后端")
    status: str = strawberry.field(
        description="状态机：Draft/Pending/Running/Paused/Done/Failed"
    )
    progress: int = strawberry.field(description="进度 0-100")
    fingerprint: Optional[str] = strawberry.field(
        default=None, description="可复现指纹（JSON）"
    )
    error: Optional[str] = strawberry.field(default=None, description="失败原因")
    error_type: Optional[str] = strawberry.field(default=None, description="失败类型")
    created_at: Optional[str] = strawberry.field(default=None, description="创建时间")
    updated_at: Optional[str] = strawberry.field(default=None, description="更新时间")


@strawberry.type
class ModelsPageType:
    items: List[ModelType] = strawberry.field(description="当前页模型列表")
    total: int = strawberry.field(description="符合条件的总条数")
    page: int = strawberry.field(description="当前页（从 1 起）")
    page_size: int = strawberry.field(description="每页条数")


@strawberry.type
class DatasetsPageType:
    items: List[DatasetType] = strawberry.field(description="当前页数据集列表")
    total: int = strawberry.field(description="总条数")
    page: int = strawberry.field(description="当前页（从 1 起）")
    page_size: int = strawberry.field(description="每页条数")


@strawberry.type
class TasksPageType:
    items: List[EvalTaskType] = strawberry.field(description="当前页任务列表")
    total: int = strawberry.field(description="符合条件的总条数")
    page: int = strawberry.field(description="当前页（从 1 起）")
    page_size: int = strawberry.field(description="每页条数")


@strawberry.input
class CreateTaskInput:
    name: str = strawberry.field(description="任务名称")
    model_id: int = strawberry.field(description="评测模型 ID")
    dataset_ids: List[int] = strawberry.field(description="数据集 ID 列表")
    backend: str = strawberry.field(default="api", description="推理后端")
    temperature: float = strawberry.field(default=0.0, description="采样温度")
    max_tokens: int = strawberry.field(default=2048, description="最大生成 tokens")


@strawberry.type
class CreateTaskResultType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    task: Optional[EvalTaskType] = strawberry.field(default=None, description="创建的任务")


@strawberry.type
class TaskActionResultType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    status: str = strawberry.field(default="", description="动作后的任务状态")




@strawberry.type
class DomainScoreType:
    domain: str = strawberry.field(description="能力域名称")
    score: float = strawberry.field(description="得分（0-100）")
    weight: float = strawberry.field(description="聚合权重")


@strawberry.type
class SampleResultType:
    sample_id: str = strawberry.field(description="样本标识")
    business_module: Optional[str] = strawberry.field(default=None, description="业务模块")
    answer: str = strawberry.field(description="模型回答")
    score: float = strawberry.field(description="样本得分")
    score_status: str = strawberry.field(description="评分状态")
    response_id: Optional[str] = strawberry.field(default=None, description="上游响应标识")
    returned_model: Optional[str] = strawberry.field(default=None, description="实际返回模型")
    prompt_tokens: Optional[int] = strawberry.field(default=None)
    completion_tokens: Optional[int] = strawberry.field(default=None)
    total_tokens: Optional[int] = strawberry.field(default=None)
    latency_ms: Optional[float] = strawberry.field(default=None)


@strawberry.type
class TaskReportType:
    success: bool = strawberry.field(description="是否成功")
    message: str = strawberry.field(description="消息")
    task_uid: str = strawberry.field(default="", description="任务外部标识")
    task_name: str = strawberry.field(default="", description="任务名称")
    model_name: str = strawberry.field(default="", description="模型名称")
    status: str = strawberry.field(default="", description="任务状态")
    composite_score: float = strawberry.field(default=0, description="综合评分")
    cost_per_task: float = strawberry.field(default=0, description="每任务成本（USD）")
    latency_p50: Optional[float] = strawberry.field(
        default=None, description="P50 时延（ms）"
    )
    throughput: Optional[float] = strawberry.field(
        default=None, description="吞吐（tokens/s）"
    )
    domain_scores: List[DomainScoreType] = strawberry.field(
        default_factory=list, description="六能力域得分"
    )
    fingerprint: Optional[str] = strawberry.field(
        default=None, description="可复现指纹（JSON）"
    )
    sample_results: List[SampleResultType] = strawberry.field(
        default_factory=list, description="样本级评测结果"
    )




@strawberry.type
class ScorePointType:
    model_id: int = strawberry.field(description="模型ID")
    name: str = strawberry.field(description="模型名称")
    vendor: str = strawberry.field(description="厂商")
    series: str = strawberry.field(description="系列")
    access_type: str = strawberry.field(description="接入方式")
    backend: str = strawberry.field(description="推理后端")
    composite_score: float = strawberry.field(description="综合评分")
    cost_per_task: float = strawberry.field(description="每任务推理成本（USD）")
    input_price_per_1m: Optional[float] = strawberry.field(default=None, description="输入价格（USD/1M tokens）")
    output_price_per_1m: Optional[float] = strawberry.field(default=None, description="输出价格（USD/1M tokens）")
    latency_p50: Optional[float] = strawberry.field(default=None, description="P50 时延（ms）")
    throughput: Optional[float] = strawberry.field(default=None, description="吞吐（tokens/s）")
    avg_total_tokens: Optional[float] = strawberry.field(
        default=None, description="单任务平均 Token 消耗（prompt+completion）"
    )
    domain_scores: List[DomainScoreType] = strawberry.field(
        default_factory=list, description="六能力域得分"
    )
    task_uid: str = strawberry.field(default="", description="溯源评测任务标识")
    on_frontier: bool = strawberry.field(default=False, description="是否位于性价比前沿")
    value_rank: int = strawberry.field(default=0, description="性价比排名（评分/成本）")
    result_created_at: Optional[str] = strawberry.field(
        default=None, description="该点对应评测结果创建时间（ISO）"
    )
    is_today_best: bool = strawberry.field(
        default=False, description="是否为当日（调度时区）综合分最高"
    )


@strawberry.type
class FrontierPointType:
    x: float = strawberry.field(description="X 轴值（每任务成本 USD）")
    y: float = strawberry.field(description="Y 轴值（综合评分）")


@strawberry.type
class ScoreGraphType:
    points: List[ScorePointType] = strawberry.field(
        default_factory=list, description="评分散点（气泡即模型）"
    )
    frontier: List[FrontierPointType] = strawberry.field(
        default_factory=list, description="性价比前沿（Pareto Frontier，按成本升序）"
    )
    vendors: List[str] = strawberry.field(
        default_factory=list, description="图中出现的厂商列表"
    )
    today_best_name: Optional[str] = strawberry.field(
        default=None, description="今日最佳模型名称（调度时区自然日；无当日结果则回退全局最高）"
    )
    today_best_score: Optional[float] = strawberry.field(
        default=None, description="今日最佳综合分"
    )
    today_best_model_id: Optional[int] = strawberry.field(
        default=None, description="今日最佳模型 ID"
    )


@strawberry.input
class ScoreGraphFilterInput:
    vendors: Optional[List[str]] = strawberry.field(default=None, description="厂商过滤")
    access_type: Optional[str] = strawberry.field(default=None, description="接入方式过滤")
    backend: Optional[str] = strawberry.field(default=None, description="推理后端过滤")
    min_score: Optional[float] = strawberry.field(default=None, description="最低综合评分")
    max_cost: Optional[float] = strawberry.field(
        default=None, description="最高每任务成本（USD）"
    )
    leaderboard_mode: Optional[str] = strawberry.field(
        default=None,
        description="榜单模式：LATEST（默认，每模型最新）| TODAY（每模型当日最新，无则回退最新）",
    )


@strawberry.type
class ComparisonModelType:
    model_id: int
    name: str
    vendor: str
    backend: str
    score: float
    cost_usd: Optional[float]
    latency_ms: Optional[float]
    throughput: Optional[float]
    task_uid: str


@strawberry.type
class ComparisonBoardType:
    key: str
    snapshots: List[str]
    scoring_protocol: str
    sample_count: int
    models: List[ComparisonModelType]
