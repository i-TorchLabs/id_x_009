"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/LocaleContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocaleToggle } from "@/components/LocaleToggle";
import { TOGGLE_ICON_BOX, toggleButtonClass } from "@/components/toggleStyles";
import { LoadingDots } from "@/components/ui/LoadingDots";
import { evalGraphqlApi, PAGE_SIZE, type DatasetItem, type ScorePoint } from "@/api/graphql";
import LeaderboardOverview from "@/components/leaderboard/LeaderboardOverview";
import { scopeGroup } from "@/components/leaderboard/scopeGroup";
import {
  type LeaderboardSort,
} from "@/components/leaderboard/LeaderboardPanel";
import { CapabilityRadar } from "@/components/leaderboard/CapabilityRadar";
import TagFilterSidebar from "@/components/leaderboard/TagFilterSidebar";
import GraphVendorMark, {
  VendorLegendDot,
} from "@/components/leaderboard/GraphVendorMark";
import DatasetCard, {
  formatCount,
  formatDatasetDate,
} from "@/components/datasets/DatasetCard";
import { AUTH_BASE } from "@/components/auth/constants";
import { getTokens, SF_DISPLAY, SF_TEXT, SF_MONO } from "@/utils/tokens";
import { vendorBrandColor } from "@/utils/vendorLogos";
import { accessI18nKey, ACCESS_TYPES, domainI18nKey } from "@/utils/domainLabels";
import {
  DATASET_TAG_DIMS,
  DATASET_TAG_DIM_I18N,
  DATASET_TAG_OPTIONS,
  datasetMatchesTags,
  emptyDatasetTagSelection,
  resolveDatasetTags,
  toggleTagInDim,
  type DatasetTagDim,
} from "@/utils/datasetTaxonomy";

const ease = [0.25, 0.4, 0.25, 1] as [number, number, number, number];
const REFRESH_MS = 60_000;
type DashView = "leaderboard" | "graph" | "datasets";

const VENDOR_PALETTE = [
  "#3B82A8",
  "#C45C4A",
  "#3D9B78",
  "#D08A3A",
  "#7B63B8",
  "#C45B7A",
  "#2A9AAF",
  "#C4A03A",
  "#8B7BB8",
  "#A86B4A",
];

const BUBBLE_FILL_OPACITY = 0.9;
const SERIES_STROKE_OPACITY = 0.55;
const PARETO_STROKE_OPACITY = 0.88;
const BUBBLE_RING_LIGHT = "rgba(255,255,255,0.92)";
const BUBBLE_RING_DARK = "rgba(255,255,255,0.28)";

function vendorColor(vendor: string, vendors: string[]): string {
  const brand = vendorBrandColor(vendor);
  if (brand !== "#6b7280") return brand;
  const sorted = [...vendors].sort();
  const i = sorted.indexOf(vendor);
  if (i < 0) return VENDOR_PALETTE[0];
  return VENDOR_PALETTE[i % VENDOR_PALETTE.length];
}

function formatCost(cost: number): string {
  if (!isFinite(cost) || cost <= 0) return "—";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  if (cost < 100) return `$${cost.toFixed(2)}`;
  return `$${cost.toFixed(0)}`;
}

function formatPrice(price: number | null, pendingLabel = "—"): string {
  return price == null ? pendingLabel : `$${price.toFixed(4)}`;
}

export default function Dashboard() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { t: tx } = useI18n();
  const tokens = getTokens(isDark);
  const {
    bg,
    card,
    surface1,
    surface3,
    fg,
    fg2,
    fg3,
    accent,
    accentFg,
    divider,
    shadow: cardShadow,
    error,
    pareto,
    badgeBg,
    inputBg,
    inputBorder,
  } = tokens;
  const panelBg = isDark ? surface1 : card;
  const nestBg = isDark ? surface3 : inputBg;
  const bubbleRing = isDark ? BUBBLE_RING_DARK : BUBBLE_RING_LIGHT;

  const [view, setView] = useState<DashView>("leaderboard");
  const [graphData, setGraphData] = useState<{
    points: ScorePoint[];
    frontier: { x: number; y: number }[];
    vendors: string[];
    todayBestName?: string | null;
  }>({ points: [], frontier: [], vendors: [], todayBestName: null });
  const [graphLoading, setGraphLoading] = useState(true);
  const [graphError, setGraphError] = useState("");
  const [hoverPoint, setHoverPoint] = useState<{
    point: ScorePoint;
    cx: number;
    cy: number;
  } | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<ScorePoint | null>(null);
  useEffect(() => {
    if (!selectedPoint) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      setSelectedPoint(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPoint]);
  const [canvasSize, setCanvasSize] = useState({ w: 960, h: 640 });
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const canvasResizeRef = useRef<ResizeObserver | null>(null);
  const [lbSort, setLbSort] = useState<LeaderboardSort>("score");
  const [lbVendor, setLbVendor] = useState("");
  const [lbAccess, setLbAccess] = useState("");
  const [lbFrontier, setLbFrontier] = useState("");
  const [lbDimension, setLbDimension] = useState("");
  const [lbQuery, setLbQuery] = useState("");
  const [isNarrow, setIsNarrow] = useState(false);
  const [showTagSidebar, setShowTagSidebar] = useState(false);
  const TAG_SIDEBAR_WIDTH = 240;

  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [datasetsLoading, setDatasetsLoading] = useState(false);
  const [datasetsError, setDatasetsError] = useState("");
  const [datasetsPage, setDatasetsPage] = useState(1);
  const [datasetsTotal, setDatasetsTotal] = useState(0);
  const [datasetQuery, setDatasetQuery] = useState("");
  const [datasetTagSel, setDatasetTagSel] = useState(emptyDatasetTagSelection);
  const [datasetSort, setDatasetSort] = useState<"name" | "samples" | "domain">("name");
  const [datasetDetail, setDatasetDetail] = useState<DatasetItem | null>(null);

  useEffect(() => {
    /* 与 /home 一致：<1024 进入窄屏堆叠，避免同站断点不一致 */
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const observeCanvas = useCallback((el: HTMLDivElement | null) => {
    if (canvasResizeRef.current) {
      canvasResizeRef.current.disconnect();
      canvasResizeRef.current = null;
    }
    if (el) {
      const ro = new ResizeObserver((entries) => {
        const rect = entries[0].contentRect;
        setCanvasSize({
          w: Math.max(320, rect.width),
          h: Math.max(280, rect.height),
        });
      });
      ro.observe(el);
      canvasResizeRef.current = ro;
    }
  }, []);

  const loadGraph = useCallback(async () => {
    setGraphLoading(true);
    setGraphError("");
    try {
      const r = await evalGraphqlApi.getScoreCostGraph();
      setGraphData(r.scoreCostGraph);
      setUpdatedAt(new Date());
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : tx("common.loadingFailed");
      setGraphError(msg || tx("common.loadingFailed"));
    } finally {
      setGraphLoading(false);
    }
  }, [tx]);

  useEffect(() => {
    void loadGraph();
    const timer = window.setInterval(() => void loadGraph(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadGraph]);

  const loadDatasets = useCallback(
    async (page = datasetsPage) => {
      setDatasetsLoading(true);
      setDatasetsError("");
      try {
        const r = await evalGraphqlApi.listDatasets({ page, pageSize: PAGE_SIZE });
        setDatasets(r.datasets.items);
        setDatasetsTotal(r.datasets.total);
        setDatasetsPage(r.datasets.page);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : tx("common.loadingFailed");
        setDatasetsError(msg || tx("common.loadingFailed"));
      } finally {
        setDatasetsLoading(false);
      }
    },
    [datasetsPage, tx],
  );

  useEffect(() => {
    if (view === "datasets") {
      void loadDatasets(datasetsPage);
    }
  }, [view, datasetsPage, loadDatasets]);

  useEffect(() => {
    return () => {
      if (canvasResizeRef.current) {
        canvasResizeRef.current.disconnect();
        canvasResizeRef.current = null;
      }
    };
  }, []);

  // The logarithmic axis requires positive costs. Keep unpriced models on the leaderboard.
  const plotted = useMemo(
    () => graphData.points.filter((p) =>
      Number.isFinite(p.compositeScore) && Number.isFinite(p.costPerTask) && p.costPerTask > 0,
    ),
    [graphData.points],
  );
  const geom = useMemo(() => {
    const points = plotted;
    const frontier = graphData.frontier.filter((f) => Number.isFinite(f.x) && f.x > 0 && Number.isFinite(f.y));
    const W = canvasSize.w;
    const H = canvasSize.h;
    const ML = 64;
    const MR = 28;
    const MT = 28;
    const MB = 56;
    const plotW = W - ML - MR;
    const plotH = H - MT - MB;

    if (points.length === 0) {
      return {
        W,
        H,
        ML,
        MR,
        MT,
        MB,
        plotW,
        plotH,
        yMin: 0,
        yMax: 100,
        logMin: 0,
        logMax: 1,
        xTicks: [] as number[],
        yTicks: [] as number[],
        toX: (_c: number) => 0,
        toY: (_s: number) => 0,
        seriesLines: [] as { pts: { x: number; y: number }[]; vendor: string }[],
        frontierPts: [] as { x: number; y: number }[],
      };
    }

    const costs = points.map((p) => p.costPerTask);
    const scores = points.map((p) => p.compositeScore);
    let cMin = Math.min(...costs);
    let cMax = Math.max(...costs);
    if (cMax <= cMin) cMax = cMin * 10;

    let sMin = Math.min(...scores);
    let sMax = Math.max(...scores);
    if (sMax <= sMin) sMax = sMin + 10;
    const sPad = Math.max(2, (sMax - sMin) * 0.1);
    const yMin = Math.max(0, Math.floor((sMin - sPad) / 5) * 5);
    const yMax = Math.min(100, Math.ceil((sMax + sPad) / 5) * 5);

    const logMin = Math.floor(Math.log10(cMin));
    const logMax = Math.ceil(Math.log10(cMax));

    const toX = (cost: number) => {
      const lc = Math.log10(Math.max(cost, 1e-6));
      const ratio = (lc - logMin) / Math.max(logMax - logMin, 1e-9);
      return ML + ratio * plotW;
    };
    const toY = (score: number) => {
      const ratio = (score - yMin) / Math.max(yMax - yMin, 1e-9);
      return MT + (1 - ratio) * plotH;
    };

    const xTicks: number[] = [];
    for (let e = logMin; e <= logMax; e++) xTicks.push(e);

    const yTicks: number[] = [];
    const yStep = Math.max(1, Math.round((yMax - yMin) / 6));
    for (let v = yMin; v <= yMax; v += yStep) yTicks.push(v);
    if (yTicks[yTicks.length - 1] !== yMax) yTicks.push(yMax);

    const groups = new Map<string, ScorePoint[]>();
    for (const p of points) {
      const key = `${p.vendor}::${p.series}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(p);
    }
    const seriesLines: { pts: { x: number; y: number }[]; vendor: string }[] = [];
    for (const g of groups.values()) {
      if (g.length >= 2) {
        const sorted = [...g].sort((a, b) => a.costPerTask - b.costPerTask);
        seriesLines.push({
          pts: sorted.map((p) => ({
            x: toX(p.costPerTask),
            y: toY(p.compositeScore),
          })),
          vendor: g[0].vendor,
        });
      }
    }

    const frontierPts = [...frontier]
      .sort((a, b) => a.x - b.x)
      .map((f) => ({ x: toX(f.x), y: toY(f.y) }));

    return {
      W,
      H,
      ML,
      MR,
      MT,
      MB,
      plotW,
      plotH,
      yMin,
      yMax,
      logMin,
      logMax,
      xTicks,
      yTicks,
      toX,
      toY,
      seriesLines,
      frontierPts,
    };
  }, [plotted, graphData.frontier, canvasSize]);

  const updatedLabel = updatedAt
    ? updatedAt.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";

  const lbVendors = useMemo(
    () => [...new Set(graphData.points.map((p) => p.vendor).filter(Boolean))].sort(),
    [graphData.points],
  );

  const leaderboardTagSidebar = (
    <TagFilterSidebar
      tokens={tokens}
      title={tx("home.panelFilters")}
      groups={[
        scopeGroup(graphData.points, tx, lbDimension, (id) => {
          setLbDimension(id);
          setLbSort("score");
        }),
        {
          id: "vendor",
          title: tx("home.filterVendor"),
          clearAllLabel: tx("home.all"),
          selected: lbVendor,
          onSelect: setLbVendor,
          options: lbVendors.map((v) => ({ id: v, label: v })),
        },
        {
          id: "access",
          title: tx("home.filterAccess"),
          clearAllLabel: tx("home.all"),
          selected: lbAccess,
          onSelect: setLbAccess,
          options: ACCESS_TYPES.map((a) => ({
            id: a,
            label: tx(accessI18nKey(a)),
          })),
        },
        {
          id: "frontier",
          title: tx("board.globalFront"),
          clearAllLabel: tx("home.all"),
          selected: lbFrontier,
          onSelect: setLbFrontier,
          options: [
            { id: "yes", label: tx("home.filterFrontierYes") },
            { id: "no", label: tx("home.filterFrontierNo") },
          ],
        },
      ]}
    />
  );

  const filteredDatasets = useMemo(() => {
    const q = datasetQuery.trim().toLowerCase();
    const list = datasets.filter((d) => {
      const tags = resolveDatasetTags({
        name: d.name,
        domain: d.domain,
        domainKey: d.domainKey,
        tags: d.tags,
      });
      if (!datasetMatchesTags(tags, datasetTagSel)) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.domain.toLowerCase().includes(q) ||
        d.snapshot.toLowerCase().includes(q)
      );
    });
    const mul = 1;
    list.sort((a, b) => {
      if (datasetSort === "samples") return (b.sampleCount - a.sampleCount) * mul;
      if (datasetSort === "domain") {
        const byDom = a.domain.localeCompare(b.domain);
        return byDom !== 0 ? byDom : a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [datasets, datasetQuery, datasetTagSel, datasetSort]);

  const datasetsTagSidebar = (
    <TagFilterSidebar
      tokens={tokens}
      title={tx("home.panelTags")}
      groups={DATASET_TAG_DIMS.map((dim: DatasetTagDim) => ({
        id: dim,
        title: tx(DATASET_TAG_DIM_I18N[dim]),
        clearAllLabel: tx("home.all"),
        selectedIds: datasetTagSel[dim],
        onToggle: (id: string) =>
          setDatasetTagSel((prev) => toggleTagInDim(prev, dim, id)),
        onClearAll: () =>
          setDatasetTagSel((prev) => ({ ...prev, [dim]: [] })),
        options: DATASET_TAG_OPTIONS[dim].map((opt) => ({
          id: opt.id,
          label: tx(opt.i18nKey),
        })),
      }))}
      footer={
        <button
          type="button"
          className="workspace-pill workspace-focusable"
          onClick={() => setDatasetTagSel(emptyDatasetTagSelection())}
          style={{
            fontFamily: SF_TEXT,
            fontSize: 14,
            fontWeight: 500,
            letterSpacing: "-0.22px",
            color: fg,
            background: "transparent",
            border: `1px solid ${accent}`,
            borderRadius: 980,
            padding: "7px 16px",
            minHeight: 36,
            cursor: "pointer",
            width: "100%",
          }}
        >
          {tx("home.dsTag.reset")}
        </button>
      }
    />
  );

  return (
    <div className="workspace-shell" style={{ background: bg, color: fg }}>
      <nav
        className="op-public-nav nav-glass flex items-center justify-between shrink-0 z-50 sticky top-0"
        style={{
          height: "var(--workspace-nav-h)",
          minHeight: "var(--workspace-nav-h)",
          padding: "0 clamp(12px, 2vw, 24px)",
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
          gap: 8,
          overflow: "hidden",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/openprobe.png" alt="" style={{ width: 22, height: 22 }} />
          <div className="min-w-0">
            <div
              style={{
                fontFamily: SF_DISPLAY,
                fontSize: "17px",
                fontWeight: 600,
                letterSpacing: "-0.374px",
                lineHeight: 1.2,
                whiteSpace: "nowrap",
              }}
            >
              {tx("common.productName")}
            </div>
            <div
              className="workspace-panel-caption"
              style={{
                marginTop: 0,
                fontSize: "11px",
                letterSpacing: "-0.08px",
                lineHeight: 1.3,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {tx("dashboard.subtitle")}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            {([
              ["leaderboard", tx("dashboard.viewLeaderboard")],
              ["graph", tx("dashboard.viewGraph")],
              ["datasets", tx("dashboard.viewDatasets")],
            ] as const).map(([key, label]) => {
              const active = view === key;
              return (
                <button
                  key={key}
                  type="button"
                  className="workspace-focusable workspace-pill"
                  onClick={() => setView(key)}
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: 14,
                    fontWeight: active ? 600 : 400,
                    letterSpacing: "-0.22px",
                    color: active ? fg : fg2,
                    background: active ? badgeBg : "transparent",
                    border: "none",
                    borderRadius: 980,
                    padding: "5px 12px",
                    minHeight: 36,
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <span className="live-chip">
            <span className="pulse-dot" aria-hidden />
            {tx("dashboard.updatedAt", { time: updatedLabel })}
          </span>
          <Link
            href={`${AUTH_BASE}/login`}
            className="workspace-pill workspace-focusable"
            style={{
              fontFamily: SF_TEXT,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "-0.16px",
              color: tokens.accentFg,
              background: tokens.accent,
              borderRadius: 980,
              padding: "5px 14px",
              minHeight: 32,
              display: "inline-flex",
              alignItems: "center",
              textDecoration: "none",
            }}
          >
            {tx("dashboard.loginCta")}
          </Link>
          <div className="flex items-center gap-0.5">
            <LocaleToggle />
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <main
        className="workspace-main workspace-page workspace-page--fill"
        style={{ display: "flex", flexDirection: "column" }}
      >
        {view === "leaderboard" ? (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: isNarrow ? "grid" : "flex",
              overflowY: isNarrow ? "auto" : undefined,
              gridAutoRows: isNarrow ? "max-content" : undefined,
              gridTemplateColumns: isNarrow ? "1fr" : undefined,
              gap: isNarrow ? 16 : 0,
              alignItems: "stretch",
              position: "relative",
            }}
          >
            {isNarrow && (
              <button
                type="button"
                className="workspace-pill workspace-focusable"
                onClick={() => setShowTagSidebar((v) => !v)}
                style={{
                  fontFamily: SF_TEXT,
                  fontSize: 13,
                  fontWeight: 500,
                  color: fg,
                  background: "transparent",
                  border: `1px solid ${tokens.accent}`,
                  borderRadius: 980,
                  padding: "5px 12px",
                  minHeight: 30,
                  cursor: "pointer",
                  justifySelf: "start",
                }}
              >
                {showTagSidebar ? tx("home.collapseFilter") : tx("home.expandFilter")}
              </button>
            )}
            {(!isNarrow || showTagSidebar) && (
              <motion.div
                key="lb-tags"
                className="card workspace-panel"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease }}
                style={{
                  width: isNarrow ? "100%" : TAG_SIDEBAR_WIDTH,
                  flexShrink: 0,
                  background: panelBg,
                  borderRadius: 12,
                  boxShadow: "var(--op-board-shadow)",
                  padding: 20,
                  overflow: "auto",
                  minHeight: 0,
                }}
              >
                {leaderboardTagSidebar}
              </motion.div>
            )}
            {!isNarrow && <div style={{ width: 16, flexShrink: 0 }} aria-hidden />}
            <motion.div
              key="lb"
              className="card workspace-panel"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease }}
              style={{
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                background: panelBg,
                borderRadius: 12,
                boxShadow: "var(--op-board-shadow)",
                padding: isNarrow ? 12 : 20,
                overflow: isNarrow ? "visible" : "auto",
              }}
            >
              <LeaderboardOverview
                dimension={lbDimension}
                onDimension={setLbDimension}
                loadFailed={!!graphError}
                points={graphData.points}
                tokens={tokens}
                t={tx}
                loading={graphLoading}
                compact
                showInlineFilters={false}
                sort={lbSort}
                onSortChange={setLbSort}
                vendorFilter={lbVendor}
                onVendorFilterChange={setLbVendor}
                accessFilter={lbAccess}
                onAccessFilterChange={setLbAccess}
                frontierFilter={lbFrontier}
                onFrontierFilterChange={setLbFrontier}
                query={lbQuery}
                onQueryChange={setLbQuery}
                todayBestName={graphData.todayBestName}
                selectedModelId={selectedPoint?.modelId}
                onSelect={setSelectedPoint}
              />
              {graphError && (
                <div style={{ fontFamily: SF_TEXT, fontSize: 13, color: error, marginTop: 12 }}>
                  {graphError}
                </div>
              )}
            </motion.div>

            <AnimatePresence>
              {selectedPoint && (
                <>
                  <motion.button
                    type="button"
                    aria-label={tx("a11y.closeDetail")}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onClick={() => setSelectedPoint(null)}
                    style={{
                      position: "absolute",
                      inset: 0,
                      border: "none",
                      padding: 0,
                      margin: 0,
                      background: isDark ? "rgba(0,0,0,0.35)" : "rgba(15,15,15,0.18)",
                      cursor: "pointer",
                      zIndex: 30,
                    }}
                  />
                  <motion.aside
                    role="dialog"
                    aria-modal="true"
                    aria-label={tx("home.panelDetail")}
                    initial={{ x: "100%" }}
                    animate={{ x: 0 }}
                    exit={{ x: "100%" }}
                    transition={{ duration: 0.28, ease }}
                    style={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      bottom: 0,
                      width: "min(360px, 92%)",
                      background: panelBg,
                      boxShadow: cardShadow,
                      zIndex: 31,
                      display: "flex",
                      flexDirection: "column",
                      gap: 16,
                      padding: 20,
                      overflowY: "auto",
                      borderRadius: "12px 0 0 12px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <div>
                        <div className="workspace-panel-title" style={{ marginBottom: 4 }}>
                          {tx("home.panelDetail")}
                        </div>
                        <div
                          style={{
                            fontFamily: SF_DISPLAY,
                            fontSize: 18,
                            fontWeight: 600,
                            color: fg,
                            letterSpacing: "-0.3px",
                          }}
                        >
                          {selectedPoint.name}
                        </div>
                        <div style={{ fontFamily: SF_TEXT, fontSize: 12, color: fg3, marginTop: 4 }}>
                          {selectedPoint.vendor}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`workspace-focusable ${toggleButtonClass(isDark)}`}
                        style={{
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          color: fg2,
                          flexShrink: 0,
                        }}
                        aria-label={tx("a11y.closeDetail")}
                        title={tx("common.close")}
                        onClick={() => setSelectedPoint(null)}
                      >
                        <svg
                          className={TOGGLE_ICON_BOX}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div style={{ fontFamily: SF_MONO, fontSize: 32, fontWeight: 600, color: fg }}>
                      {selectedPoint.compositeScore.toFixed(1)}
                    </div>
                    <CapabilityRadar
                      domainScores={selectedPoint.domainScores}
                      fg={fg}
                      fg3={fg3}
                      accent={tokens.accent}
                      t={tx}
                      size={200}
                    />
                  </motion.aside>
                </>
              )}
            </AnimatePresence>
          </div>
        ) : view === "graph" ? (
        <motion.div
          key="graph"
          className="card workspace-panel"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, ease }}
          style={{
            flex: 1,
            minHeight: 0,
            background: panelBg,
            borderRadius: 12,
            boxShadow: cardShadow,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 16,
            position: "relative",
          }}
        >
          <div className="workspace-panel-header" style={{ marginBottom: 0, flexShrink: 0 }}>
            <div className="workspace-panel-title">{tx("home.tabGraph")}</div>
            <div className="workspace-panel-caption">{tx("home.graphCaption")}</div>
          </div>

          <div
            className="score-graph-stage workspace-nested-tile"
            style={{
              background: nestBg,
              flex: 1,
              minHeight: 360,
            }}
          >
          {graphData.vendors.length > 0 && (
            <div className="score-graph-stage__legend">
              {[...graphData.vendors].sort().map((v) => (
                <span key={v} className="workspace-legend-chip">
                  <VendorLegendDot vendor={v} size={16} />
                  {v}
                </span>
              ))}
              {graphData.frontier.length >= 2 && (
                <span className="workspace-legend-chip">
                  <svg width="18" height="8" style={{ display: "inline-block" }}>
                    <line
                      x1="0"
                      y1="4"
                      x2="18"
                      y2="4"
                      stroke={pareto}
                      strokeOpacity={PARETO_STROKE_OPACITY}
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                  </svg>
                  {tx("home.paretoFront")}
                </span>
              )}
            </div>
          )}

          <div
            ref={observeCanvas}
            className="score-graph-stage__canvas"
          >
            {graphLoading && graphData.points.length === 0 ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "100%",
                  minHeight: "360px",
                }}
              >
                <LoadingDots color="bg-current" />
              </div>
            ) : plotted.length === 0 ? (
              <div className="workspace-empty" style={{ height: "100%", minHeight: "360px" }}>
                <div className="workspace-empty-icon" aria-hidden>
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="6" cy="16" r="2.2" />
                    <circle cx="12" cy="8" r="2.2" />
                    <circle cx="18" cy="12" r="2.2" />
                    <path d="M8 15l3.2-5.5M14 9.5l3.2 2" />
                  </svg>
                </div>
                {graphData.points.length ? tx("board.noAxis", { axis: tx("home.costPerTask") }) : tx("home.emptyEvalData")}
              </div>
            ) : (
              <svg width={geom.W} height={geom.H} style={{ display: "block" }}>
                {geom.yTicks.map((v) => (
                  <line
                    key={`gy-${v}`}
                    x1={geom.ML}
                    x2={geom.W - geom.MR}
                    y1={geom.toY(v)}
                    y2={geom.toY(v)}
                    stroke={fg}
                    strokeOpacity={isDark ? 0.08 : 0.055}
                    strokeWidth={1}
                  />
                ))}
                {geom.xTicks.map((e) => (
                  <line
                    key={`gx-${e}`}
                    x1={geom.toX(Math.pow(10, e))}
                    x2={geom.toX(Math.pow(10, e))}
                    y1={geom.MT}
                    y2={geom.H - geom.MB}
                    stroke={fg}
                    strokeOpacity={isDark ? 0.08 : 0.055}
                    strokeWidth={1}
                  />
                ))}

                <line
                  x1={geom.ML}
                  x2={geom.W - geom.MR}
                  y1={geom.H - geom.MB}
                  y2={geom.H - geom.MB}
                  stroke={fg}
                  strokeOpacity={isDark ? 0.28 : 0.22}
                  strokeWidth={1}
                />
                <line
                  x1={geom.ML}
                  x2={geom.ML}
                  y1={geom.MT}
                  y2={geom.H - geom.MB}
                  stroke={fg}
                  strokeOpacity={isDark ? 0.28 : 0.22}
                  strokeWidth={1}
                />

                {geom.xTicks.map((e) => {
                  const v = Math.pow(10, e);
                  const x = geom.toX(v);
                  let label: string;
                  if (v >= 1) label = `$${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}`;
                  else label = `$${v.toFixed(Math.abs(e))}`;
                  return (
                    <text
                      key={`tx-${e}`}
                      x={x}
                      y={geom.H - geom.MB + 20}
                      textAnchor="middle"
                      style={{ fontFamily: SF_MONO, fontSize: "10px", fill: fg3 }}
                    >
                      {label}
                    </text>
                  );
                })}
                {geom.yTicks.map((v) => (
                  <text
                    key={`ty-${v}`}
                    x={geom.ML - 10}
                    y={geom.toY(v) + 4}
                    textAnchor="end"
                    style={{ fontFamily: SF_MONO, fontSize: "10px", fill: fg3 }}
                  >
                    {v}
                  </text>
                ))}

                <text
                  x={geom.ML + geom.plotW / 2}
                  y={geom.H - 10}
                  textAnchor="middle"
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: "11px",
                    fill: fg3,
                    letterSpacing: "-0.08px",
                  }}
                >
                  {tx("home.axisCostLog")}
                </text>
                <text
                  x={16}
                  y={geom.MT + geom.plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90, 16, ${geom.MT + geom.plotH / 2})`}
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: "11px",
                    fill: fg3,
                    letterSpacing: "-0.08px",
                  }}
                >
                  {tx("home.compositeScore")}
                </text>

                {geom.seriesLines.map((line, i) => (
                  <polyline
                    key={`series-${i}`}
                    points={line.pts.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="none"
                    stroke={vendorColor(line.vendor, graphData.vendors)}
                    strokeOpacity={SERIES_STROKE_OPACITY}
                    strokeWidth={1.4}
                  />
                ))}

                {geom.frontierPts.length >= 2 &&
                  (() => {
                    const pts = geom.frontierPts;
                    const bottom = geom.H - geom.MB;
                    const right = geom.W - geom.MR;
                    let stair = `M ${pts[0].x},${pts[0].y}`;
                    for (let i = 1; i < pts.length; i++) {
                      stair += ` H ${pts[i].x} V ${pts[i].y}`;
                    }
                    const area = `${stair} H ${right} V ${bottom} H ${pts[0].x} Z`;
                    const last = pts[pts.length - 1];
                    return (
                      <>
                        <motion.path
                          d={area}
                          fill={pareto}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: isDark ? 0.08 : 0.05 }}
                          transition={{ duration: 0.8, delay: 0.5, ease }}
                          style={{ pointerEvents: "none" }}
                        />
                        <motion.path
                          d={stair}
                          fill="none"
                          stroke={pareto}
                          strokeOpacity={PARETO_STROKE_OPACITY}
                          strokeWidth={1.6}
                          strokeDasharray="6 4"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.8, delay: 0.3, ease }}
                        />
                        {pts.map((p, i) => (
                          <circle
                            key={`fp-${i}`}
                            cx={p.x}
                            cy={p.y}
                            r={3.5}
                            fill={pareto}
                            fillOpacity={0.9}
                            style={{ pointerEvents: "none" }}
                          />
                        ))}
                        <text
                          x={Math.min(last.x + 4, right)}
                          y={last.y - 12}
                          textAnchor="end"
                          style={{
                            fontFamily: SF_TEXT,
                            fontSize: "11px",
                            fill: pareto,
                            letterSpacing: "-0.08px",
                            fontWeight: 600,
                          }}
                        >
                          {tx("home.paretoBest")}
                        </text>
                        <text
                          x={right - 6}
                          y={bottom - 10}
                          textAnchor="end"
                          style={{
                            fontFamily: SF_TEXT,
                            fontSize: "11px",
                            fill: pareto,
                            opacity: 0.45,
                            letterSpacing: "-0.08px",
                          }}
                        >
                          {tx("home.dominatedHint")}
                        </text>
                      </>
                    );
                  })()}

                {hoverPoint && (
                  <g style={{ pointerEvents: "none" }}>
                    <line
                      x1={geom.ML}
                      x2={hoverPoint.cx}
                      y1={hoverPoint.cy}
                      y2={hoverPoint.cy}
                      stroke={fg}
                      strokeOpacity={0.18}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={hoverPoint.cx}
                      x2={hoverPoint.cx}
                      y1={hoverPoint.cy}
                      y2={geom.H - geom.MB}
                      stroke={fg}
                      strokeOpacity={0.18}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  </g>
                )}

                {plotted.map((p, idx) => {
                  const cx = geom.toX(p.costPerTask);
                  const cy = geom.toY(p.compositeScore);
                  const isHovered = hoverPoint?.point.modelId === p.modelId;
                  const isSelected = selectedPoint?.modelId === p.modelId;
                  const r = isHovered ? 20 : isSelected ? 18 : 16;
                  return (
                    <GraphVendorMark
                      key={p.modelId}
                      id={p.modelId}
                      vendor={p.vendor}
                      nameHint={p.name}
                      cx={cx}
                      cy={cy}
                      r={r}
                      selected={isSelected}
                      hovered={isHovered}
                      onFrontier={p.onFrontier}
                      accent={accent}
                      pareto={pareto}
                      ring={bubbleRing}
                      index={idx}
                      ease={ease}
                      onEnter={() => setHoverPoint({ point: p, cx, cy })}
                      onLeave={() => setHoverPoint(null)}
                      onClick={() => setSelectedPoint(isSelected ? null : p)}
                    />
                  );
                })}
              </svg>
            )}

            {hoverPoint && (
              <motion.div
                className="graph-tooltip"
                initial={{ opacity: 0, y: 4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.18, ease }}
                style={{
                  position: "absolute",
                  left: Math.min(hoverPoint.cx + 16, geom.W - 200),
                  top: Math.max(hoverPoint.cy - 12, 8),
                  background: isDark ? "rgba(28,28,30,0.92)" : "rgba(255,255,255,0.92)",
                  borderRadius: "12px",
                  boxShadow: cardShadow,
                  padding: "12px 14px",
                  pointerEvents: "none",
                  zIndex: 10,
                  minWidth: "170px",
                }}
              >
                <div
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "14px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "-0.22px",
                    marginBottom: "2px",
                  }}
                >
                  {hoverPoint.point.name}
                </div>
                <div
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: "12px",
                    color: fg3,
                    marginBottom: "8px",
                  }}
                >
                  {hoverPoint.point.vendor}
                </div>
                {hoverPoint.point.onFrontier && (
                  <div
                    style={{
                      fontFamily: SF_TEXT,
                      fontSize: "11px",
                      color: pareto,
                      fontWeight: 600,
                      marginBottom: "6px",
                    }}
                  >
                    {tx("home.paretoLegend")}
                  </div>
                )}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "auto auto",
                    gap: "4px 14px",
                    fontFamily: SF_MONO,
                    fontSize: "12px",
                    color: fg2,
                  }}
                >
                  <span style={{ color: fg3 }}>{tx("home.scoreShort")}</span>
                  <span style={{ fontWeight: 600, color: fg }}>
                    {hoverPoint.point.compositeScore.toFixed(1)}
                  </span>
                  <span style={{ color: fg3 }}>{tx("home.costShort")}</span>
                  <span>{formatCost(hoverPoint.point.costPerTask)}</span>
                  <span style={{ color: fg3 }}>{tx("home.colInputPrice")}</span>
                  <span>
                    {formatPrice(
                      hoverPoint.point.inputPricePer1m,
                      tx("home.pendingPrice"),
                    )}
                  </span>
                  <span style={{ color: fg3 }}>{tx("home.colOutputPrice")}</span>
                  <span>
                    {formatPrice(
                      hoverPoint.point.outputPricePer1m,
                      tx("home.pendingPrice"),
                    )}
                  </span>
                  <span style={{ color: fg3 }}>{tx("home.valueForMoney")}</span>
                  <span>#{hoverPoint.point.valueRank}</span>
                </div>
              </motion.div>
            )}

            {graphError && (
              <div
                style={{
                  position: "absolute",
                  top: 12,
                  right: 12,
                  fontFamily: SF_TEXT,
                  fontSize: 12,
                  color: error,
                  background: isDark ? "rgba(28,28,30,0.92)" : "rgba(255,255,255,0.92)",
                  borderRadius: 8,
                  padding: "6px 10px",
                  boxShadow: cardShadow,
                  zIndex: 5,
                }}
              >
                {graphError}
              </div>
            )}
          </div>
          </div>

          <AnimatePresence>
            {selectedPoint && view === "graph" && (
              <>
                <motion.button
                  type="button"
                  aria-label={tx("a11y.closeDetail")}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => setSelectedPoint(null)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    border: "none",
                    padding: 0,
                    margin: 0,
                    background: isDark ? "rgba(0,0,0,0.35)" : "rgba(15,15,15,0.18)",
                    cursor: "pointer",
                    zIndex: 20,
                  }}
                />
                <motion.aside
                  role="dialog"
                  aria-modal="true"
                  aria-label={tx("home.panelDetail")}
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.28, ease }}
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 0,
                    bottom: 0,
                    width: "min(360px, 92%)",
                    background: panelBg,
                    boxShadow: cardShadow,
                    zIndex: 21,
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: 20,
                    overflowY: "auto",
                    borderRadius: "12px 0 0 12px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <div>
                      <div className="workspace-panel-title" style={{ marginBottom: 4 }}>
                        {tx("home.panelDetail")}
                      </div>
                      <div
                        style={{
                          fontFamily: SF_DISPLAY,
                          fontSize: 18,
                          fontWeight: 600,
                          color: fg,
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {selectedPoint.name}
                      </div>
                      <div style={{ fontFamily: SF_TEXT, fontSize: 12, color: fg3, marginTop: 4 }}>
                        {selectedPoint.vendor}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`workspace-focusable ${toggleButtonClass(isDark)}`}
                      style={{
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        color: fg2,
                        flexShrink: 0,
                      }}
                      aria-label={tx("a11y.closeDetail")}
                      title={tx("common.close")}
                      onClick={() => setSelectedPoint(null)}
                    >
                      <svg
                        className={TOGGLE_ICON_BOX}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div style={{ fontFamily: SF_MONO, fontSize: 32, fontWeight: 600, color: fg }}>
                    {selectedPoint.compositeScore.toFixed(1)}
                  </div>
                  <CapabilityRadar
                    domainScores={selectedPoint.domainScores}
                    fg={fg}
                    fg3={fg3}
                    accent={tokens.accent}
                    t={tx}
                    size={200}
                  />
                </motion.aside>
              </>
            )}
          </AnimatePresence>
        </motion.div>
        ) : (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: isNarrow ? "grid" : "flex",
              gridTemplateColumns: isNarrow ? "1fr" : undefined,
              gap: isNarrow ? 16 : 0,
              alignItems: "stretch",
            }}
          >
            {isNarrow && (
              <button
                type="button"
                className="workspace-pill workspace-focusable"
                onClick={() => setShowTagSidebar((v) => !v)}
                style={{
                  fontFamily: SF_TEXT,
                  fontSize: 13,
                  fontWeight: 500,
                  color: fg,
                  background: "transparent",
                  border: `1px solid ${accent}`,
                  borderRadius: 980,
                  padding: "5px 12px",
                  minHeight: 30,
                  cursor: "pointer",
                  justifySelf: "start",
                }}
              >
                {showTagSidebar ? tx("home.collapseFilter") : tx("home.expandFilter")}
              </button>
            )}
            {(!isNarrow || showTagSidebar) && (
              <motion.div
                key="ds-tags"
                className="card workspace-panel"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease }}
                style={{
                  width: isNarrow ? "100%" : TAG_SIDEBAR_WIDTH,
                  flexShrink: 0,
                  background: panelBg,
                  borderRadius: 12,
                  boxShadow: cardShadow,
                  padding: 20,
                  overflow: "auto",
                  minHeight: 0,
                }}
              >
                {datasetsTagSidebar}
              </motion.div>
            )}
            {!isNarrow && <div style={{ width: 16, flexShrink: 0 }} aria-hidden />}
            <motion.div
              key="ds"
              className="card workspace-panel"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease }}
              style={{
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                background: panelBg,
                borderRadius: 12,
                boxShadow: cardShadow,
                padding: 24,
                overflow: "auto",
              }}
            >
              <div style={{ marginBottom: 16 }}>
                <div
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: 21,
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "0.23px",
                    lineHeight: 1.19,
                  }}
                >
                  {tx("home.tabDatasets")}
                </div>
                <div
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: 13,
                    color: fg3,
                    marginTop: 4,
                    letterSpacing: "-0.16px",
                  }}
                >
                  {tx("home.datasetsCaption")}
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-3"
                style={{ marginBottom: 16 }}
              >
                <input
                  type="search"
                  value={datasetQuery}
                  onChange={(e) => setDatasetQuery(e.target.value)}
                  placeholder={tx("home.datasetsSearchPlaceholder")}
                  className="workspace-input workspace-focusable"
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: 14,
                    color: fg,
                    background: inputBg,
                    border: `1px solid ${inputBorder}`,
                    borderRadius: 12,
                    padding: "8px 12px",
                    minHeight: 36,
                    minWidth: 200,
                    flex: "1 1 220px",
                    outline: "none",
                  }}
                />
                <span style={{ fontFamily: SF_TEXT, fontSize: 13, color: fg3 }}>
                  {tx("home.datasetsResultCount", { n: filteredDatasets.length })}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["name", tx("home.datasetsSortName")],
                      ["samples", tx("home.datasetsSortSamples")],
                      ["domain", tx("home.datasetsSortDomain")],
                    ] as const
                  ).map(([key, label]) => {
                    const active = datasetSort === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className="workspace-pill workspace-focusable"
                        onClick={() => setDatasetSort(key)}
                        style={{
                          fontFamily: SF_TEXT,
                          fontSize: 12,
                          fontWeight: active ? 600 : 400,
                          color: active ? accentFg : fg2,
                          background: active ? accent : badgeBg,
                          border: "none",
                          borderRadius: 980,
                          padding: "5px 12px",
                          minHeight: 28,
                          cursor: "pointer",
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {datasetsError && (
                <div style={{ fontFamily: SF_TEXT, fontSize: 14, color: error, marginBottom: 12 }}>
                  {datasetsError}
                </div>
              )}

              {filteredDatasets.length === 0 && !datasetsLoading ? (
                <div className="workspace-empty">{tx("home.noDatasets")}</div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: isNarrow
                      ? "1fr"
                      : "repeat(auto-fill, minmax(min(100%, 320px), 1fr))",
                    gap: 16,
                    alignItems: "stretch",
                  }}
                >
                  {filteredDatasets.map((d, idx) => (
                    <motion.div
                      key={d.id}
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        duration: 0.45,
                        delay: Math.min(idx * 0.04, 0.24),
                        ease,
                      }}
                      style={{ height: "100%", display: "flex" }}
                    >
                      <DatasetCard
                        dataset={d}
                        tokens={tokens}
                        t={tx}
                        onClick={() => {
                          setDatasetDetail(d);
                          void (async () => {
                            try {
                              const r = await evalGraphqlApi.recordDatasetView(d.id);
                              const next = r.recordDatasetView;
                              if (!next?.success) return;
                              const viewCount =
                                next.viewCount ?? (d.viewCount ?? 0) + 1;
                              setDatasets((prev) =>
                                prev.map((item) =>
                                  item.id === d.id ? { ...item, viewCount } : item,
                                ),
                              );
                              setDatasetDetail((prev) =>
                                prev && prev.id === d.id
                                  ? { ...prev, viewCount }
                                  : prev,
                              );
                            } catch {
                              /* ignore */
                            }
                          })();
                        }}
                      />
                    </motion.div>
                  ))}
                </div>
              )}

              {datasetsLoading && datasets.length === 0 && (
                <div style={{ display: "flex", justifyContent: "center", padding: 24 }}>
                  <LoadingDots color="bg-current" />
                </div>
              )}

              {datasetsTotal > PAGE_SIZE && (
                <div
                  className="flex items-center justify-between flex-wrap gap-3"
                  style={{ marginTop: 16 }}
                >
                  <span style={{ fontFamily: SF_TEXT, fontSize: 13, color: fg3 }}>
                    {tx("home.pageSummary", {
                      total: datasetsTotal,
                      page: datasetsPage,
                      size: PAGE_SIZE,
                    })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="workspace-pill workspace-focusable"
                      disabled={datasetsPage <= 1}
                      onClick={() => setDatasetsPage((p) => Math.max(1, p - 1))}
                      style={{
                        fontFamily: SF_TEXT,
                        fontSize: 13,
                        color: fg,
                        background: badgeBg,
                        border: "none",
                        borderRadius: 980,
                        padding: "5px 12px",
                        minHeight: 30,
                        cursor: datasetsPage <= 1 ? "default" : "pointer",
                        opacity: datasetsPage <= 1 ? 0.5 : 1,
                      }}
                    >
                      {tx("home.pagePrev")}
                    </button>
                    <span style={{ fontFamily: SF_MONO, fontSize: 12, color: fg }}>
                      {datasetsPage} / {Math.max(1, Math.ceil(datasetsTotal / PAGE_SIZE))}
                    </span>
                    <button
                      type="button"
                      className="workspace-pill workspace-focusable"
                      disabled={datasetsPage >= Math.ceil(datasetsTotal / PAGE_SIZE)}
                      onClick={() =>
                        setDatasetsPage((p) =>
                          Math.min(Math.ceil(datasetsTotal / PAGE_SIZE), p + 1),
                        )
                      }
                      style={{
                        fontFamily: SF_TEXT,
                        fontSize: 13,
                        color: fg,
                        background: badgeBg,
                        border: "none",
                        borderRadius: 980,
                        padding: "5px 12px",
                        minHeight: 30,
                        cursor:
                          datasetsPage >= Math.ceil(datasetsTotal / PAGE_SIZE)
                            ? "default"
                            : "pointer",
                        opacity:
                          datasetsPage >= Math.ceil(datasetsTotal / PAGE_SIZE) ? 0.5 : 1,
                      }}
                    >
                      {tx("home.pageNext")}
                    </button>
                  </div>
                </div>
              )}

              {datasetDetail && (
                <div
                  role="dialog"
                  aria-modal="true"
                  onClick={() => setDatasetDetail(null)}
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 80,
                    background: "rgba(0,0,0,0.36)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 20,
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      width: "min(520px, 100%)",
                      background: card,
                      borderRadius: 12,
                      boxShadow: cardShadow,
                      padding: "16px 20px 18px",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: SF_DISPLAY,
                        fontSize: 21,
                        fontWeight: 600,
                        color: fg,
                        letterSpacing: "0.23px",
                        marginBottom: 12,
                      }}
                    >
                      {datasetDetail.name}
                    </div>
                    <div
                      className="flex items-start justify-between gap-2"
                      style={{ marginBottom: 12 }}
                    >
                      <div className="flex flex-wrap gap-1.5" style={{ flex: 1 }}>
                        <span
                          style={{
                            fontFamily: SF_MONO,
                            fontSize: 12,
                            fontWeight: 600,
                            color: fg2,
                            background: badgeBg,
                            borderRadius: 980,
                            padding: "4px 10px",
                          }}
                        >
                          v{datasetDetail.version}
                        </span>
                        <span
                          style={{
                            fontFamily: SF_TEXT,
                            fontSize: 12,
                            fontWeight: 600,
                            color: fg2,
                            background: badgeBg,
                            borderRadius: 980,
                            padding: "4px 10px",
                          }}
                        >
                          {tx(domainI18nKey(datasetDetail.domain)) ===
                          tx("home.domain.unknown")
                            ? datasetDetail.domain
                            : tx(domainI18nKey(datasetDetail.domain))}
                        </span>
                      </div>
                      {datasetDetail.isNew && (
                        <span
                          style={{
                            fontFamily: SF_TEXT,
                            fontSize: 12,
                            fontWeight: 600,
                            color: accentFg,
                            background: accent,
                            borderRadius: 980,
                            padding: "4px 10px",
                          }}
                        >
                          {tx("home.datasetNewBadge")}
                        </span>
                      )}
                    </div>
                    <div style={{ fontFamily: SF_MONO, fontSize: 12, color: fg3, marginBottom: 10 }}>
                      {datasetDetail.snapshot}
                    </div>
                    <div
                      style={{
                        fontFamily: SF_TEXT,
                        fontSize: 14,
                        color: fg2,
                        letterSpacing: "-0.22px",
                        lineHeight: 1.5,
                        marginBottom: 14,
                      }}
                    >
                      {datasetDetail.description}
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr 1fr",
                        gap: 8,
                        alignItems: "center",
                        fontFamily: SF_TEXT,
                        fontSize: 13,
                        color: fg3,
                        marginBottom: 16,
                      }}
                    >
                      <span>
                        {tx("home.samples", {
                          count: formatCount(datasetDetail.sampleCount),
                        })}
                      </span>
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        {formatCount(datasetDetail.viewCount ?? 0)}
                      </span>
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                        {formatDatasetDate(
                          datasetDetail.updatedAt || datasetDetail.createdAt,
                        )}
                      </span>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className="workspace-pill workspace-focusable"
                        onClick={() => setDatasetDetail(null)}
                        style={{
                          fontFamily: SF_TEXT,
                          fontSize: 13,
                          color: fg,
                          background: badgeBg,
                          border: "none",
                          borderRadius: 980,
                          padding: "7px 16px",
                          minHeight: 34,
                          cursor: "pointer",
                        }}
                      >
                        {tx("common.close")}
                      </button>
                      <Link
                        href={`${AUTH_BASE}/login`}
                        className="workspace-pill workspace-focusable"
                        style={{
                          fontFamily: SF_TEXT,
                          fontSize: 13,
                          fontWeight: 600,
                          color: accentFg,
                          background: accent,
                          border: "none",
                          borderRadius: 980,
                          padding: "7px 16px",
                          minHeight: 34,
                          display: "inline-flex",
                          alignItems: "center",
                        }}
                      >
                        {tx("dashboard.loginCta")}
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </main>
    </div>
  );
}
