/** 评分图谱 / 图例 / 柱状图：厂商 → Logo 资源（对齐 OpenCompass 官方图标） */

export type VendorLogoKey =
  | "openai"
  | "anthropic"
  | "google"
  | "alibaba"
  | "deepseek"
  | "zhipu"
  | "moonshot"
  | "meta"
  | "mistral"
  | "bytedance"
  | "xai"
  | "minimax"
  | "tencent"
  | "xiaomi"
  | "stepfun"
  | "antgroup"
  | "default";

/** 精确厂商名（归一化小写后）→ key，优先于模糊正则 */
const EXACT: Record<string, VendorLogoKey> = {
  openai: "openai",
  "open ai": "openai",
  anthropic: "anthropic",
  google: "google",
  "google deepmind": "google",
  deepmind: "google",
  gemini: "google",
  alibaba: "alibaba",
  "alibaba cloud": "alibaba",
  qwen: "alibaba",
  tongyi: "alibaba",
  通义: "alibaba",
  dashscope: "alibaba",
  deepseek: "deepseek",
  zhipu: "zhipu",
  "zhipu ai": "zhipu",
  智谱: "zhipu",
  智谱ai: "zhipu",
  chatglm: "zhipu",
  moonshot: "moonshot",
  "moonshot ai": "moonshot",
  kimi: "moonshot",
  月之暗面: "moonshot",
  meta: "meta",
  "meta ai": "meta",
  facebook: "meta",
  llama: "meta",
  mistral: "mistral",
  "mistral ai": "mistral",
  bytedance: "bytedance",
  "byte dance": "bytedance",
  字节跳动: "bytedance",
  doubao: "bytedance",
  豆包: "bytedance",
  seed: "bytedance",
  xai: "xai",
  "x.ai": "xai",
  grok: "xai",
  minimax: "minimax",
  "mini max": "minimax",
  稀宇科技: "minimax",
  tencent: "tencent",
  腾讯: "tencent",
  hunyuan: "tencent",
  混元: "tencent",
  xiaomi: "xiaomi",
  小米: "xiaomi",
  mimo: "xiaomi",
  stepfun: "stepfun",
  阶跃星辰: "stepfun",
  step: "stepfun",
  antgroup: "antgroup",
  "ant group": "antgroup",
  ant: "antgroup",
  蚂蚁: "antgroup",
  蚂蚁集团: "antgroup",
  ling: "antgroup",
};

/**
 * 模糊匹配（厂商名或模型名 hint）。顺序：更具体的优先。
 * 注意避免过宽规则（如裸 seed / glm 误伤）。
 */
const ALIASES: Array<{ key: VendorLogoKey; match: RegExp }> = [
  { key: "openai", match: /openai|chatgpt|(^|[^a-z])gpt[\s_-]?\d/i },
  { key: "anthropic", match: /anthropic|claude/i },
  { key: "google", match: /google|gemini|deepmind/i },
  { key: "alibaba", match: /alibaba|qwen|tongyi|通义|dashscope/i },
  { key: "deepseek", match: /deepseek/i },
  { key: "zhipu", match: /zhipu|智谱|chatglm|(^|[^a-z])glm[\s_-]?\d/i },
  { key: "moonshot", match: /moonshot|kimi|月之暗面/i },
  { key: "meta", match: /meta|llama|facebook/i },
  { key: "mistral", match: /mistral|mixtral/i },
  { key: "bytedance", match: /bytedance|byte\s*dance|doubao|豆包|字节/i },
  { key: "xai", match: /\bx[\s._-]?ai\b|grok/i },
  { key: "minimax", match: /minimax|稀宇/i },
  { key: "tencent", match: /tencent|腾讯|hunyuan|混元|(^|[^a-z])hy\d/i },
  { key: "xiaomi", match: /xiaomi|小米|mimo/i },
  { key: "stepfun", match: /stepfun|阶跃|(^|[^a-z])step[\s_-]?\d/i },
  { key: "antgroup", match: /ant\s*group|蚂蚁|(^|[^a-z])ling[\s_-]?\d/i },
];

function normalizeVendor(raw: string): string {
  return (raw || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * 解析厂商 Logo key。
 * @param vendor 厂商字段（优先）
 * @param hint 可选：模型名 / 系列，厂商缺失或 Unknown 时作兜底
 */
export function vendorLogoKey(vendor: string, hint?: string): VendorLogoKey {
  const raw = (vendor || "").trim();
  const norm = normalizeVendor(raw);
  if (norm && norm !== "unknown" && norm !== "n/a" && norm !== "-") {
    if (EXACT[norm]) return EXACT[norm];
    for (const a of ALIASES) {
      if (a.match.test(raw)) return a.key;
    }
  }
  const h = (hint || "").trim();
  if (h) {
    const hn = normalizeVendor(h);
    if (EXACT[hn]) return EXACT[hn];
    for (const a of ALIASES) {
      if (a.match.test(h)) return a.key;
    }
  }
  return "default";
}

/** 静态资源路径（放在 public/vendors） */
export function vendorLogoSrc(vendor: string, hint?: string): string {
  return `/vendors/${vendorLogoKey(vendor, hint)}.svg`;
}

/** 品牌主色：选中环 / 连线兜底 */
export function vendorBrandColor(vendor: string, hint?: string): string {
  switch (vendorLogoKey(vendor, hint)) {
    case "openai":
      return "#10a37f";
    case "anthropic":
      return "#d4a27f";
    case "google":
      return "#4285f4";
    case "alibaba":
      return "#ff6a00";
    case "deepseek":
      return "#4d6bfe";
    case "zhipu":
      return "#3859ff";
    case "moonshot":
      return "#1a1a2e";
    case "meta":
      return "#0668e1";
    case "mistral":
      return "#ff7000";
    case "bytedance":
      return "#3c8cff";
    case "xai":
      return "#111111";
    case "minimax":
      return "#e10600";
    case "tencent":
      return "#12b7f5";
    case "xiaomi":
      return "#ff6900";
    case "stepfun":
      return "#0055ff";
    case "antgroup":
      return "#1677ff";
    default:
      return "#6b7280";
  }
}

export type VendorCountryCode = "us" | "cn" | "fr" | "unknown";

/** 厂商总部所在国（柱状图顶部国旗） */
export function vendorCountryCode(vendor: string, hint?: string): VendorCountryCode {
  switch (vendorLogoKey(vendor, hint)) {
    case "openai":
    case "anthropic":
    case "google":
    case "meta":
    case "xai":
      return "us";
    case "alibaba":
    case "deepseek":
    case "zhipu":
    case "moonshot":
    case "bytedance":
    case "minimax":
    case "tencent":
    case "xiaomi":
    case "stepfun":
    case "antgroup":
      return "cn";
    case "mistral":
      return "fr";
    default:
      return "unknown";
  }
}

export function vendorFlagSrc(vendor: string, hint?: string): string {
  return `/flags/${vendorCountryCode(vendor, hint)}.svg`;
}
