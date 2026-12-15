import type { ScorePoint } from "@/api/graphql";
import type { TranslateFn } from "@/i18n";
import type { TagFilterGroup } from "./TagFilterSidebar";
import { dimensions, domainLabel } from "./boardData";

const glyphs: Record<string, string> = {
  "": "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  reasoning: "M7 4H3v5m14-5h4v5M7 20H3v-5m14 5h4v-5M8 12l3 3 5-6",
  language: "M4 3h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6 4V4a1 1 0 0 1 1-1ZM7 8h10M7 12h6",
  alignment: "M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM9 11l2 2 4-4",
  longctx: "M5 3h14v18H5zM9 8h6M9 12h6M9 16h4",
  multimodal: "M3 4h18v16H3z M3 17l5-5 4 4 3-3 6 6 M16 8a1.5 1.5 0 1 0 .1 0z",
  business: "M4 7h16a1 1 0 0 1 1 1v12H3V8a1 1 0 0 1 1-1ZM9 7V4h6v3M3 12h18M10 12v2h4v-2",
};

export function scopeGroup(
  points: ScorePoint[],
  t: TranslateFn,
  selected: string,
  onSelect: (key: string) => void,
): TagFilterGroup {
  return {
    id: "dimension",
    title: t("board.scope"),
    showClearAll: false,
    selected,
    onSelect,
    options: ["", ...dimensions(points)].map((id) => ({
      id,
      label: domainLabel(id, t),
      icon: (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          aria-hidden
        >
          <path d={glyphs[id] ?? glyphs[""]} />
        </svg>
      ),
    })),
  };
}
