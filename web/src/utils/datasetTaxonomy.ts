import { normalizeDomainKey, type DomainKey } from "@/utils/domainLabels";

/** OpenCompass 风格四维标签（评测对象 / 学科领域 / 核心领域 / 来源） */

const BUSINESS_SUBJECTS = ["finance", "economics", "accounting", "marketing", "management"] as const;

export const DATASET_TAG_DIMS = ["target", "subject", "core", "source"] as const;
export type DatasetTagDim = (typeof DATASET_TAG_DIMS)[number];

export type DatasetTagIds = Record<DatasetTagDim, string[]>;

export const DATASET_TAG_OPTIONS: Record<
  DatasetTagDim,
  { id: string; i18nKey: string }[]
> = {
  target: [
    { id: "llm", i18nKey: "home.dsTag.target.llm" },
    { id: "multimodal", i18nKey: "home.dsTag.target.multimodal" },
    { id: "science", i18nKey: "home.dsTag.target.science" },
    { id: "agent", i18nKey: "home.dsTag.target.agent" },
    { id: "physics_ai", i18nKey: "home.dsTag.target.physicsAi" },
  ],
  subject: [
    ...BUSINESS_SUBJECTS.map(id => ({ id, i18nKey: `home.dsTag.subject.${id}` })),
    { id: "math", i18nKey: "home.dsTag.subject.math" },
    { id: "stats", i18nKey: "home.dsTag.subject.stats" },
    { id: "physics", i18nKey: "home.dsTag.subject.physics" },
    { id: "chemistry", i18nKey: "home.dsTag.subject.chemistry" },
    { id: "biology", i18nKey: "home.dsTag.subject.biology" },
    { id: "astronomy", i18nKey: "home.dsTag.subject.astronomy" },
    { id: "earth", i18nKey: "home.dsTag.subject.earth" },
    { id: "psychology", i18nKey: "home.dsTag.subject.psychology" },
    { id: "info", i18nKey: "home.dsTag.subject.info" },
    { id: "medicine", i18nKey: "home.dsTag.subject.medicine" },
  ],
  core: [
    { id: "cross_modal", i18nKey: "home.dsTag.core.crossModal" },
    { id: "task_exec", i18nKey: "home.dsTag.core.taskExec" },
    { id: "safety", i18nKey: "home.dsTag.core.safety" },
    { id: "image", i18nKey: "home.dsTag.core.image" },
    { id: "science_reason", i18nKey: "home.dsTag.core.scienceReason" },
    { id: "video", i18nKey: "home.dsTag.core.video" },
    { id: "vis_gen", i18nKey: "home.dsTag.core.visGen" },
    { id: "instruction", i18nKey: "home.dsTag.core.instruction" },
  ],
  source: [
    { id: "official", i18nKey: "home.dsTag.source.official" },
    { id: "collab", i18nKey: "home.dsTag.source.collab" },
    { id: "opensource", i18nKey: "home.dsTag.source.opensource" },
    { id: "selfdev", i18nKey: "home.dsTag.source.selfdev" },
  ],
};

/** 按数据集名称覆盖来源等标签（优先于能力域默认） */
const NAME_TAXONOMY_OVERRIDES: { match: RegExp; tags: DatasetTagIds }[] = [
  {
    match: /finqa|accounting|economics/i,
    tags: {
      target: ["llm"],
      subject: ["math", "info"],
      core: ["science_reason", "task_exec"],
      source: ["selfdev"],
    },
  },
];

export const DATASET_TAG_DIM_I18N: Record<DatasetTagDim, string> = {
  target: "home.dsTag.dimTarget",
  subject: "home.dsTag.dimSubject",
  core: "home.dsTag.dimCore",
  source: "home.dsTag.dimSource",
};

/** 按能力域映射到四维标签；缺省按名称兜底 */
const DOMAIN_TAXONOMY: Record<DomainKey, DatasetTagIds> = {
  reasoning: {
    target: ["llm"],
    subject: ["math", "info"],
    core: ["science_reason"],
    source: ["opensource"],
  },
  language: {
    target: ["llm"],
    subject: ["info"],
    core: ["instruction"],
    source: ["opensource"],
  },
  alignment: {
    target: ["llm"],
    subject: ["info", "psychology"],
    core: ["safety"],
    source: ["opensource"],
  },
  longctx: {
    target: ["llm"],
    subject: ["info"],
    core: ["task_exec"],
    source: ["opensource"],
  },
  multimodal: {
    target: ["multimodal"],
    subject: ["info"],
    core: ["cross_modal", "image"],
    source: ["opensource"],
  },
  business: {
    target: ["llm"],
    subject: ["math", "info"],
    core: ["science_reason", "task_exec"],
    source: ["opensource"],
  },
};

const EMPTY_TAGS: DatasetTagIds = {
  target: [],
  subject: [],
  core: [],
  source: [],
};

export function resolveDatasetTags(input: {
  name?: string;
  domain?: string;
  domainKey?: string | null;
  tags?: Partial<DatasetTagIds> | null;
}): DatasetTagIds {
  const name = (input.name || "").toLowerCase();
  const subject = BUSINESS_SUBJECTS.find(id => name === `business-suite-${id}-100`);
  if (subject) return { ...DOMAIN_TAXONOMY.business, subject: [subject] };
  if (name === "finqa-reviewed-test-100") return DOMAIN_TAXONOMY.business;
  for (const rule of NAME_TAXONOMY_OVERRIDES) {
    if (rule.match.test(name)) {
      return { ...rule.tags };
    }
  }
  if (input.tags) {
    const fromApi: DatasetTagIds = {
      target: [...(input.tags.target || [])],
      subject: [...(input.tags.subject || [])],
      core: [...(input.tags.core || [])],
      source: [...(input.tags.source || [])],
    };
    if (DATASET_TAG_DIMS.some((d) => fromApi[d].length > 0)) {
      return fromApi;
    }
  }
  const key =
    normalizeDomainKey(input.domainKey || "") || normalizeDomainKey(input.domain || "");
  if (key && DOMAIN_TAXONOMY[key]) {
    return DOMAIN_TAXONOMY[key];
  }
  if (name.includes("mmmu") || name.includes("mmbench") || name.includes("vision")) {
    return DOMAIN_TAXONOMY.multimodal;
  }
  if (name.includes("safety") || name.includes("align")) {
    return DOMAIN_TAXONOMY.alignment;
  }
  if (name.includes("long") || name.includes("ruler")) {
    return DOMAIN_TAXONOMY.longctx;
  }
  if (name.includes("fin") || name.includes("business")) {
    return DOMAIN_TAXONOMY.business;
  }
  if (name.includes("arena") || name.includes("gen")) {
    return DOMAIN_TAXONOMY.language;
  }
  if (name.includes("mmlu") || name.includes("reason")) {
    return DOMAIN_TAXONOMY.reasoning;
  }
  return {
    ...EMPTY_TAGS,
    target: ["llm"],
    subject: ["info"],
    source: ["opensource"],
  };
}

/** 维度内 OR、维度间 AND；某维未选则不限制 */
export function datasetMatchesTags(
  tags: DatasetTagIds,
  selected: Partial<Record<DatasetTagDim, string[]>>,
): boolean {
  for (const dim of DATASET_TAG_DIMS) {
    const picked = selected[dim] || [];
    if (picked.length === 0) continue;
    const have = tags[dim] || [];
    if (!picked.some((id) => have.includes(id))) return false;
  }
  return true;
}

export function emptyDatasetTagSelection(): Record<DatasetTagDim, string[]> {
  return { target: [], subject: [], core: [], source: [] };
}

export function toggleTagInDim(
  current: Record<DatasetTagDim, string[]>,
  dim: DatasetTagDim,
  id: string,
): Record<DatasetTagDim, string[]> {
  const list = current[dim] || [];
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  return { ...current, [dim]: next };
}
