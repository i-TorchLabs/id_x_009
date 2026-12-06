/** 六能力域：后端 ScorePoint 用中文 label，种子数据集可能用 key */

export const DOMAIN_ORDER = [
  "reasoning",
  "language",
  "alignment",
  "longctx",
  "multimodal",
  "business",
] as const;

export type DomainKey = (typeof DOMAIN_ORDER)[number];

const DOMAIN_ALIASES: Record<DomainKey, string[]> = {
  reasoning: ["reasoning", "客观知识与推理", "推理"],
  language: ["language", "语言与生成", "语言"],
  alignment: ["alignment", "对齐与安全", "对齐"],
  longctx: ["longctx", "longcontext", "长上下文"],
  multimodal: ["multimodal", "多模态"],
  business: ["business", "业务专项", "业务"],
};

export function normalizeDomainKey(domain: string): DomainKey | null {
  const raw = domain.trim();
  const compact = raw.toLowerCase().replace(/[^a-z]/g, "");
  for (const key of DOMAIN_ORDER) {
    const aliases = DOMAIN_ALIASES[key];
    if (aliases.some((a) => a === raw || a.toLowerCase() === raw.toLowerCase())) {
      return key;
    }
    if (compact && aliases.some((a) => a.toLowerCase().replace(/[^a-z]/g, "") === compact)) {
      return key;
    }
  }
  return null;
}

export function domainI18nKey(domain: string): string {
  const key = normalizeDomainKey(domain);
  if (!key) return "home.domain.unknown";
  return `home.domain.${key}`;
}

export function domainScoreOf(
  scores: { domain: string; score: number }[] | undefined,
  key: DomainKey,
): number | null {
  if (!scores?.length) return null;
  const aliases = DOMAIN_ALIASES[key];
  const hit = scores.find((d) => {
    const n = normalizeDomainKey(d.domain);
    if (n === key) return true;
    return aliases.some((a) => a === d.domain);
  });
  return hit ? hit.score : null;
}

export const ACCESS_TYPES = ["api", "opensource", "selfhost"] as const;

export function accessI18nKey(access: string): string {
  const key = access.toLowerCase();
  if (key === "api") return "home.access.api";
  if (key === "opensource") return "home.access.opensource";
  if (key === "selfhost") return "home.access.selfhost";
  return "home.access.unknown";
}
