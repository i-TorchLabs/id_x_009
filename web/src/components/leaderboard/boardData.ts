import type { ScorePoint } from "@/api/graphql";
import type { TranslateFn } from "@/i18n";
import { DOMAIN_ORDER, normalizeDomainKey } from "@/utils/domainLabels";
import type { LeaderboardPanelProps } from "./LeaderboardPanel";

export type Axis = "costPerTask" | "latencyP50";
export type BoardProps = LeaderboardPanelProps & {
  dimension: string;
  onDimension: (id: string) => void;
  onOpenCompare?: () => void;
  loadFailed?: boolean;
};

export function domainId(raw: string): string {
  return normalizeDomainKey(raw) || raw.trim();
}
export function domainLabel(id: string, t: TranslateFn) {
  if (!id) return t("home.sortByScore");
  const key = normalizeDomainKey(id);
  return key ? t(`home.domain.${key}`) : id;
}
export function dimensions(points: ScorePoint[]) {
  const keys = new Set(
    points.flatMap((p) => (p.domainScores ?? []).map((d) => domainId(d.domain)).filter(Boolean)),
  );
  return [...new Set([...DOMAIN_ORDER.filter((d) => keys.has(d)), ...keys])];
}
export function score(p: ScorePoint, id: string): number | null {
  const n = id ? p.domainScores?.find((d) => domainId(d.domain) === id)?.score : p.compositeScore;
  return n != null && Number.isFinite(n) ? n : null;
}
export function positive(v: number | null | undefined) {
  return v != null && Number.isFinite(v) && v > 0 ? v : null;
}
export function amount(v: number | null | undefined) {
  if (positive(v) == null || v == null) return "—";
  if (v < 0.0001) return "<$0.0001";
  return "$" + v.toFixed(v < 0.01 ? 4 : v < 1 ? 3 : 2);
}
export function numberText(v: number | null | undefined, digits = 1) {
  return v == null || !Number.isFinite(v) ? "—" : v.toFixed(digits);
}
export type Row = { p: ScorePoint; value: number; rank: number };

export type Limits = { budget?: number; min?: number };
export function isSample() {
  return typeof document !== "undefined" && document.documentElement.dataset.sample === "true";
}
export function boardData(props: BoardProps, limits: Limits = {}) {
  const { points, dimension, vendorFilter, accessFilter, frontierFilter, sort, query } = props;
  const pool = points.filter(
    (p) =>
      (limits.budget == null || (positive(p.costPerTask) ?? Infinity) <= limits.budget) &&
      (!vendorFilter || p.vendor === vendorFilter) &&
      (!accessFilter || p.accessType === accessFilter) &&
      (!frontierFilter || (frontierFilter === "yes" ? p.onFrontier === true : p.onFrontier === false)),
  );
  const ranked: Row[] = [];
  const q = query?.trim().toLowerCase();
  const matches = (p: ScorePoint) =>
    !q || [p.name, p.series, p.vendor].some((s) => s?.toLowerCase().includes(q));
  let missing = 0;
  for (const p of pool) {
    const value = score(p, dimension);
    if (value === null && matches(p)) missing++;
    if (value !== null && (limits.min == null || value >= limits.min)) ranked.push({ p, value, rank: 0 });
  }
  ranked.sort((a, b) => b.value - a.value || a.p.name.localeCompare(b.p.name));
  ranked.forEach((m, i) => {
    m.rank = i && m.value === ranked[i - 1].value ? ranked[i - 1].rank : i + 1;
  });
  const rows = ranked.filter(({ p }) => matches(p));
  const scope = rows.map((m) => m.p);
  const best = rows[0];
  // valueRank is the platform's overall ranking, never a per-domain estimate.
  const priced = rows.filter((r) => positive(r.p.valueRank) && positive(r.p.costPerTask));
  const value =
    dimension || priced.length < 2 ? undefined : priced.sort((a, b) => a.p.valueRank - b.p.valueRank)[0];
  const list = rows.slice();
  if (sort && sort !== "score") {
    const key = sort === "value" ? "valueRank" : sort === "latency" ? "latencyP50" : "costPerTask";
    const order = ({ p }: Row) =>
      key === "valueRank" && !positive(p.costPerTask) ? Infinity : (positive(p[key]) ?? Infinity);
    list.sort((a, b) => order(a) - order(b) || a.rank - b.rank);
  }
  return { scope, rows, best, value, list, total: ranked.length, missing };
}

// Recompute the boundary for this projection without changing the platform's onFrontier flag.
export function projection(rows: Row[], axis: Axis) {
  const dots = rows
    .flatMap((row) => {
      const x = positive(row.p[axis]);
      return x === null ? [] : [{ ...row, x }];
    })
    .sort((a, b) => a.x - b.x || b.value - a.value);
  let high = -Infinity;
  const line = dots.filter((d) => {
    if (d.value <= high) return false;
    high = d.value;
    return true;
  });
  return { dots, line };
}

export function downloadRows(list: Row[], props: BoardProps, context: string) {
  const { t, dimension, points } = props;
  const domains = dimensions(points);
  const columns = [
    t("board.scope"),
    t("board.rank"),
    t("home.colName"),
    t("home.colVendor"),
    t("home.colAccess"),
    t("home.sortByScore"),
    ...domains.map((k) => domainLabel(k, t)),
    t("home.costPerTask") + " (USD)",
    t("home.latencyP50") + " (ms)",
    t("home.throughput") + " (Token/s)",
    t("board.tokens"),
    t("home.colInputPrice"),
    t("home.colOutputPrice"),
    t("home.colValueRank"),
    t("board.globalFront"),
    t("guide.priority"),
    t("guide.source"),
    t("board.within"),
  ];
  const values = list.map(({ p, rank, value }) => [
    domainLabel(dimension, t),
    rank,
    p.name,
    p.vendor,
    p.accessType,
    score(p, ""),
    ...domains.map((k) => score(p, k)),
    positive(p.costPerTask),
    positive(p.latencyP50),
    positive(p.throughput),
    positive(p.avgTotalTokens),
    p.inputPricePer1m,
    p.outputPricePer1m,
    positive(p.valueRank),
    p.onFrontier == null ? null : Number(p.onFrontier),
    value,
    isSample() ? t("guide.sample") : t("guide.source"),
    context,
  ]);
  const quote = (cell: string | number | null | undefined) => {
    const text = String(cell ?? "");
    const guard = typeof cell === "string" && /^\s*[=+@-]/.test(text) ? "'" : "";
    return '"' + guard + text.replaceAll('"', '""') + '"';
  };
  const text = [columns, ...values].map((line) => line.map(quote).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  a.download = `OpenProbe-${isSample() ? "sample-" : ""}${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
