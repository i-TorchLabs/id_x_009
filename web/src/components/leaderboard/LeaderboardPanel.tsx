"use client";

import React, { useMemo, useState } from "react";
import type { ScorePoint } from "@/api/graphql";
import type { DesignTokens } from "@/utils/tokens";
import { SF_DISPLAY, SF_MONO, SF_TEXT } from "@/utils/tokens";
import {
  ACCESS_TYPES,
  DOMAIN_ORDER,
  accessI18nKey,
  domainI18nKey,
  domainScoreOf,
  type DomainKey,
} from "@/utils/domainLabels";
import LeaderboardHero from "@/components/leaderboard/LeaderboardHero";
import LeaderboardRankCharts from "@/components/leaderboard/LeaderboardRankCharts";

export type LeaderboardSort = "score" | "value" | "cost" | "latency";

export interface LeaderboardPanelProps {
  points: ScorePoint[];
  tokens: DesignTokens;
  t: (key: string, params?: Record<string, string | number>) => string;
  selectedModelId?: string | number | null;
  onSelect?: (point: ScorePoint) => void;
  /** 对比清单中的 modelId */
  compareIds?: Array<string | number>;
  onToggleCompare?: (point: ScorePoint) => void;
  loading?: boolean;
  compact?: boolean;
  showExport?: boolean;
  /** 为 false 时不渲染内联标签筛选（改由左侧侧边栏承接） */
  showInlineFilters?: boolean;
  sort?: LeaderboardSort;
  onSortChange?: (sort: LeaderboardSort) => void;
  vendorFilter?: string;
  onVendorFilterChange?: (vendor: string) => void;
  accessFilter?: string;
  onAccessFilterChange?: (access: string) => void;
  /** 前沿筛选："" 全部 / "yes" 是 / "no" 否 */
  frontierFilter?: string;
  onFrontierFilterChange?: (frontier: string) => void;
  query?: string;
  onQueryChange?: (query: string) => void;
  /** 后端计算的今日最佳模型名；缺省则回退为当前 points 最高综合分 */
  todayBestName?: string | null;
}

function formatCost(cost: number): string {
  if (!isFinite(cost) || cost <= 0) return "—";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  if (cost < 100) return `$${cost.toFixed(2)}`;
  return `$${cost.toFixed(0)}`;
}

function formatPrice(price: number | null): string {
  return price == null ? "—" : `$${price.toFixed(4)}`;
}

export function AccessBadge({
  access,
  tokens,
  t,
}: {
  access: string;
  tokens: DesignTokens;
  t: (key: string) => string;
}) {
  return (
    <span
      className="inline-flex items-center"
      style={{
        fontFamily: SF_TEXT,
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "-0.08px",
        color: tokens.fg2,
        background: tokens.badgeBg,
        borderRadius: "980px",
        padding: "3px 9px",
        whiteSpace: "nowrap",
        lineHeight: 1.3,
      }}
    >
      {t(accessI18nKey(access))}
    </span>
  );
}

function exportCsv(points: ScorePoint[], t: LeaderboardPanelProps["t"]) {
  const headers = [
    t("home.colRank"),
    t("home.colName"),
    t("home.colVendor"),
    t("home.colAccess"),
    t("home.colAvg"),
    ...DOMAIN_ORDER.map((d) => t(domainI18nKey(d))),
    t("home.costShort"),
    t("home.latencyP50"),
    t("home.colInputPrice"),
    t("home.colOutputPrice"),
    t("home.colValueRank"),
    t("home.colPareto"),
  ];
  const sorted = [...points].sort((a, b) => b.compositeScore - a.compositeScore);
  const rows = sorted.map((p, idx) => [
    String(idx + 1),
    p.name,
    p.vendor,
    p.accessType,
    p.compositeScore.toFixed(2),
    ...DOMAIN_ORDER.map((d) => {
      const s = domainScoreOf(p.domainScores, d);
      return s == null ? "" : s.toFixed(2);
    }),
    String(p.costPerTask),
    p.latencyP50 == null ? "" : String(p.latencyP50),
    p.inputPricePer1m == null ? "" : String(p.inputPricePer1m),
    p.outputPricePer1m == null ? "" : String(p.outputPricePer1m),
    String(p.valueRank || ""),
    p.onFrontier ? "1" : "0",
  ]);
  const escape = (cell: string) => `"${cell.replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((r) => r.map(escape).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `torchlabs-leaderboard-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function LeaderboardPanel({
  points,
  tokens,
  t,
  selectedModelId = null,
  onSelect,
  compareIds = [],
  onToggleCompare,
  loading = false,
  compact = false,
  showExport = true,
  showInlineFilters = true,
  sort: sortProp,
  onSortChange,
  vendorFilter: vendorProp,
  onVendorFilterChange,
  accessFilter: accessProp,
  onAccessFilterChange,
  frontierFilter: frontierProp,
  onFrontierFilterChange,
  query: queryProp,
  onQueryChange,
  todayBestName = null,
}: LeaderboardPanelProps) {
  const { fg, fg2, fg3, fg4, accent, accentFg, badgeBg, inputBg, inputBorder, surface3, isDark } = tokens;
  const nestBg = isDark ? surface3 : inputBg;

  const [sortInternal, setSortInternal] = useState<LeaderboardSort>("score");
  const [vendorInternal, setVendorInternal] = useState("");
  const [accessInternal, setAccessInternal] = useState("");
  const [frontierInternal, setFrontierInternal] = useState("");
  const [queryInternal, setQueryInternal] = useState("");

  const sort = sortProp ?? sortInternal;
  const setSort = onSortChange ?? setSortInternal;
  const vendorFilter = vendorProp ?? vendorInternal;
  const setVendorFilter = onVendorFilterChange ?? setVendorInternal;
  const accessFilter = accessProp ?? accessInternal;
  const setAccessFilter = onAccessFilterChange ?? setAccessInternal;
  const frontierFilter = frontierProp ?? frontierInternal;
  const setFrontierFilter = onFrontierFilterChange ?? setFrontierInternal;
  const query = queryProp ?? queryInternal;
  const setQuery = onQueryChange ?? setQueryInternal;

  const vendors = useMemo(
    () => [...new Set(points.map((p) => p.vendor).filter(Boolean))].sort(),
    [points],
  );

  const stats = useMemo(() => {
    if (points.length === 0) {
      return { count: 0, avg: 0, frontier: 0, todayBest: todayBestName?.trim() || "—" };
    }
    const avg = points.reduce((s, p) => s + p.compositeScore, 0) / points.length;
    const frontier = points.filter((p) => p.onFrontier).length;
    const flagged = points.find((p) => p.isTodayBest);
    const best = points.reduce((a, b) => (b.compositeScore > a.compositeScore ? b : a));
    return {
      count: points.length,
      avg,
      frontier,
      todayBest: todayBestName?.trim() || flagged?.name || best.name,
    };
  }, [points, todayBestName]);

  const ranked = useMemo(() => {
    let list = [...points];
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.vendor.toLowerCase().includes(q) ||
          p.series.toLowerCase().includes(q),
      );
    }
    if (vendorFilter) list = list.filter((p) => p.vendor === vendorFilter);
    if (accessFilter) list = list.filter((p) => p.accessType === accessFilter);
    if (frontierFilter === "yes") list = list.filter((p) => p.onFrontier);
    if (frontierFilter === "no") list = list.filter((p) => !p.onFrontier);

    list.sort((a, b) => {
      if (sort === "value") return (a.valueRank || 9999) - (b.valueRank || 9999);
      if (sort === "cost") return a.costPerTask - b.costPerTask;
      if (sort === "latency") {
        const la = a.latencyP50 ?? Number.POSITIVE_INFINITY;
        const lb = b.latencyP50 ?? Number.POSITIVE_INFINITY;
        return la - lb;
      }
      return b.compositeScore - a.compositeScore;
    });
    return list;
  }, [points, sort, vendorFilter, accessFilter, frontierFilter, query]);

  const chip = (active: boolean, label: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="workspace-focusable workspace-pill"
      style={{
        fontFamily: SF_TEXT,
        fontSize: "13px",
        fontWeight: active ? 600 : 400,
        letterSpacing: "-0.16px",
        color: active ? accentFg : fg2,
        background: active ? accent : badgeBg,
        border: "none",
        borderRadius: "980px",
        padding: "7px 16px",
        minHeight: 34,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );

  const filterRow = (children: React.ReactNode) => (
    <div
      className="flex flex-wrap items-center justify-center"
      style={{ gap: 8 }}
    >
      {children}
    </div>
  );

  return (
    <div className="workspace-panel-stack" style={{ gap: 16 }}>
      <div className="flex items-start justify-between flex-wrap gap-3 workspace-panel-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="workspace-panel-title">{t("home.tabLeaderboard")}</div>
          <div className="workspace-panel-caption">{t("home.leaderboardCaption")}</div>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {showExport && points.length > 0 && (
            <button
              type="button"
              className="workspace-pill workspace-focusable"
              onClick={() => exportCsv(ranked.length ? ranked : points, t)}
              style={{
                fontFamily: SF_TEXT,
                fontSize: 13,
                fontWeight: 500,
                letterSpacing: "-0.16px",
                color: fg,
                background: "transparent",
                border: `1px solid ${accent}`,
                borderRadius: 980,
                padding: "7px 16px",
                minHeight: 34,
                cursor: "pointer",
              }}
            >
              {t("home.exportCsv")}
            </button>
          )}
        </div>
      </div>

      <LeaderboardHero points={points} tokens={tokens} t={t} />

      {/* 顶部统计：放大 + 今日最佳；数值/标签跨卡片横向对齐 */}
      <div
        className="leaderboard-stat-grid"
        style={{
          display: "grid",
          gap: 16,
          width: "100%",
          margin: "0",
        }}
      >
        {[
          { label: t("home.statModels"), value: String(stats.count) },
          {
            label: t("home.statAvgScore"),
            value: stats.count ? stats.avg.toFixed(1) : "—",
          },
          { label: t("home.statFrontier"), value: String(stats.frontier) },
          {
            label: t("home.statTodayBest"),
            value: stats.todayBest,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="workspace-nested-tile"
            style={{
              background: nestBg,
              padding: "40px 28px 34px",
              minHeight: 200,
              display: "grid",
              gridTemplateRows: "88px 28px",
              alignItems: "center",
              justifyItems: "center",
              gap: 12,
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                fontFamily: SF_DISPLAY,
                fontSize: 52,
                fontWeight: 600,
                color: fg,
                letterSpacing: "-0.8px",
                lineHeight: 1,
                width: "100%",
                maxWidth: "100%",
                height: 88,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                textAlign: "center",
                padding: "0 8px",
                boxSizing: "border-box",
              }}
              title={s.value}
            >
              {s.value}
            </div>
            <div
              style={{
                fontFamily: SF_TEXT,
                fontSize: 16,
                fontWeight: 500,
                color: fg3,
                letterSpacing: "-0.16px",
                lineHeight: 1.3,
                height: 28,
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {s.label}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
        <input
          type="search"
          className="workspace-input workspace-focusable"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("home.leaderboardSearchPlaceholder")}
          style={{
            fontFamily: SF_TEXT,
            fontSize: 14,
            letterSpacing: "-0.22px",
            color: fg,
            background: inputBg,
            border: `1px solid ${inputBorder}`,
            borderRadius: 12,
            padding: "10px 16px",
            minHeight: 40,
            width: "100%",
            maxWidth: 420,
            boxSizing: "border-box",
            textAlign: "center",
          }}
        />
      </div>

      {showInlineFilters && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filterRow(
            <>
              {chip(sort === "score", t("home.sortByScore"), () => setSort("score"))}
              {chip(sort === "value", t("home.sortByValue"), () => setSort("value"))}
              {chip(sort === "cost", t("home.sortByCost"), () => setSort("cost"))}
              {chip(sort === "latency", t("home.sortByLatency"), () => setSort("latency"))}
            </>,
          )}

          {filterRow(
            <>
              {chip(vendorFilter === "", t("home.all"), () => setVendorFilter(""))}
              {vendors.map((v) => chip(vendorFilter === v, v, () => setVendorFilter(v)))}
            </>,
          )}

          {filterRow(
            <>
              {chip(accessFilter === "", t("home.all"), () => setAccessFilter(""))}
              {ACCESS_TYPES.map((a) =>
                chip(accessFilter === a, t(accessI18nKey(a)), () => setAccessFilter(a)),
              )}
            </>,
          )}

          {filterRow(
            <>
              {chip(frontierFilter === "", t("home.all"), () => setFrontierFilter(""))}
              {chip(frontierFilter === "yes", t("home.filterFrontierYes"), () => setFrontierFilter("yes"))}
              {chip(frontierFilter === "no", t("home.filterFrontierNo"), () => setFrontierFilter("no"))}
            </>,
          )}
        </div>
      )}

      {loading && points.length === 0 ? (
        <div className="workspace-empty">{t("home.loading")}</div>
      ) : ranked.length === 0 ? (
        <div className="workspace-empty">{t("home.emptyLeaderboard")}</div>
      ) : (
        <div style={{ overflowX: "auto", minHeight: 0 }}>
          <table className="workspace-table" style={{ minWidth: compact ? 860 : 1100 }}>
            <thead>
              <tr>
                {onToggleCompare && <th style={{ width: 36 }} />}
                <th>{t("home.colRank")}</th>
                <th>{t("home.colName")}</th>
                <th>{t("home.colVendor")}</th>
                <th>{t("home.colAccess")}</th>
                <th>{t("home.colAvg")}</th>
                {DOMAIN_ORDER.map((d) => (
                  <th key={d}>{t(domainI18nKey(d))}</th>
                ))}
                <th>{t("home.costShort")}</th>
                <th>{t("home.latencyP50")}</th>
                <th>{t("home.colInputPrice")}</th>
                <th>{t("home.colOutputPrice")}</th>
                <th>{t("home.colValueRank")}</th>
                <th>{t("home.colPareto")}</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((p, idx) => {
                const selected = String(selectedModelId) === String(p.modelId);
                const inCompare = compareIds.some((id) => String(id) === String(p.modelId));
                return (
                  <tr
                    key={String(p.modelId)}
                    data-row
                    onClick={() => onSelect?.(p)}
                    style={{
                      cursor: onSelect ? "pointer" : "default",
                      background: selected ? inputBg : "transparent",
                    }}
                  >
                    {onToggleCompare && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={inCompare}
                          onChange={() => onToggleCompare(p)}
                          aria-label={t("home.joinCompare")}
                          style={{ accentColor: fg, width: 14, height: 14, cursor: "pointer" }}
                        />
                      </td>
                    )}
                    <td style={{ fontFamily: SF_MONO, fontSize: 12, color: fg3, fontWeight: 600 }}>
                      {idx + 1}
                    </td>
                    <td>
                      <div
                        style={{
                          fontFamily: SF_DISPLAY,
                          fontSize: 14,
                          fontWeight: 600,
                          letterSpacing: "-0.22px",
                          color: fg,
                        }}
                      >
                        {p.name}
                      </div>
                      <div style={{ fontFamily: SF_TEXT, fontSize: 11, color: fg4, marginTop: 2 }}>
                        {p.series}
                      </div>
                    </td>
                    <td style={{ color: fg2, whiteSpace: "nowrap" }}>{p.vendor}</td>
                    <td>
                      <AccessBadge access={p.accessType} tokens={tokens} t={t} />
                    </td>
                    <td style={{ fontFamily: SF_MONO, fontWeight: 600, color: fg, fontSize: 13 }}>
                      {p.compositeScore.toFixed(1)}
                    </td>
                    {DOMAIN_ORDER.map((d: DomainKey) => {
                      const s = domainScoreOf(p.domainScores, d);
                      return (
                        <td
                          key={d}
                          style={{
                            fontFamily: SF_MONO,
                            fontSize: 12,
                            color: s == null ? fg4 : fg2,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {s == null ? "—" : s.toFixed(1)}
                        </td>
                      );
                    })}
                    <td style={{ fontFamily: SF_MONO, fontSize: 12, color: fg2, whiteSpace: "nowrap" }}>
                      {formatCost(p.costPerTask)}
                    </td>
                    <td style={{ fontFamily: SF_MONO, fontSize: 12, color: fg2, whiteSpace: "nowrap" }}>
                      {p.latencyP50 == null ? "—" : `${p.latencyP50.toFixed(0)}ms`}
                    </td>
                    <td style={{ fontFamily: SF_MONO, fontSize: 12, color: fg2, whiteSpace: "nowrap" }}>
                      {formatPrice(p.inputPricePer1m)}
                    </td>
                    <td style={{ fontFamily: SF_MONO, fontSize: 12, color: fg2, whiteSpace: "nowrap" }}>
                      {formatPrice(p.outputPricePer1m)}
                    </td>
                    <td style={{ fontFamily: SF_MONO, fontSize: 12, color: fg2 }}>
                      #{p.valueRank || "—"}
                    </td>
                    <td style={{ fontSize: 12, color: p.onFrontier ? fg : fg4, fontWeight: p.onFrontier ? 600 : 400 }}>
                      {p.onFrontier ? t("home.paretoYes") : t("home.paretoNo")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {ranked.length > 0 && (
        <div style={{ fontFamily: SF_TEXT, fontSize: 13, color: fg3, letterSpacing: "-0.16px" }}>
          {t("home.modelFilterResult", { n: ranked.length })}
        </div>
      )}

      <LeaderboardRankCharts points={ranked.length ? ranked : points} tokens={tokens} t={t} />
    </div>
  );
}
