/** 评分图谱 / 图例：厂商 → Logo 资源 */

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
  | "default";

const ALIASES: Array<{ key: VendorLogoKey; match: RegExp }> = [
  { key: "openai", match: /openai|chatgpt|^gpt\b/i },
  { key: "anthropic", match: /anthropic|claude/i },
  { key: "google", match: /google|gemini|deepmind/i },
  { key: "alibaba", match: /alibaba|qwen|通义|dashscope/i },
  { key: "deepseek", match: /deepseek/i },
  { key: "zhipu", match: /zhipu|智谱|chatglm|glm/i },
  { key: "moonshot", match: /moonshot|kimi|月之暗面/i },
  { key: "meta", match: /meta|llama|facebook/i },
  { key: "mistral", match: /mistral|mixtral/i },
  { key: "bytedance", match: /bytedance|byteDance|doubao|豆包|seed/i },
  { key: "xai", match: /\bxai\b|grok/i },
];

export function vendorLogoKey(vendor: string): VendorLogoKey {
  const raw = (vendor || "").trim();
  if (!raw) return "default";
  for (const a of ALIASES) {
    if (a.match.test(raw)) return a.key;
  }
  return "default";
}

/** 静态资源路径（放在 public/vendors） */
export function vendorLogoSrc(vendor: string): string {
  return `/vendors/${vendorLogoKey(vendor)}.svg`;
}

/** 品牌主色：选中环 / 连线兜底 */
export function vendorBrandColor(vendor: string): string {
  switch (vendorLogoKey(vendor)) {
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
      return "#3b82f6";
    case "xai":
      return "#e8e8e8";
    default:
      return "#6b7280";
  }
}

export type VendorCountryCode = "us" | "cn" | "fr" | "unknown";

/** 厂商总部所在国（柱状图顶部国旗） */
export function vendorCountryCode(vendor: string): VendorCountryCode {
  switch (vendorLogoKey(vendor)) {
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
      return "cn";
    case "mistral":
      return "fr";
    default:
      return "unknown";
  }
}

export function vendorFlagSrc(vendor: string): string {
  return `/flags/${vendorCountryCode(vendor)}.svg`;
}
