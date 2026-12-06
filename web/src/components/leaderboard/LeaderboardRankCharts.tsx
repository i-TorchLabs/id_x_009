"use client";

import React, { useMemo } from "react";
import type { ScorePoint } from "@/api/graphql";
import type { DesignTokens } from "@/utils/tokens";
import { SF_DISPLAY, SF_MONO, SF_TEXT } from "@/utils/tokens";
import { domainScoreOf } from "@/utils/domainLabels";
import { vendorFlagSrc, vendorLogoSrc } from "@/utils/vendorLogos";

export type RankChartDim =
  | "throughput"
  | "tokens"
  | "apiPrice"
  | "business"
  | "composite";

type RankRow = {
  id: string;
  name: string;
  vendor: string;
  value: number;
  display: string;
};

const DIMS: RankChartDim[] = [
  "throughput",
  "tokens",
  "apiPrice",
  "business",
  "composite",
];

const TOP_N = 12;
const CHART_H = 200;
/** 柱间距 / 最小柱宽（对齐 OpenCompass minmax(45px, 1fr)） */
const BAR_GAP = 10;
const BAR_MIN_W = 48;
/**
 * 斜向模型名：对齐 OpenCompass
 * `transform: rotate(-60deg); transform-origin: right top; right: 50%; text-align: right`
 */
const LABEL_ANGLE = -60;
const LABEL_FONT_PX = 12;
const LABEL_LINE_H = 18;
/** Logo 下方到斜向文字顶部的偏移（OpenCompass top: 36px） */
const LABEL_TOP = 36;
const MODEL_SLOT_PAD_TOP = 8;
const MODEL_AREA_MIN_H = 131;
const FLAG_W = 20;
const FLAG_H = 14;
const LOGO_SIZE = 20;

/** 估算斜向标签区高度：top 偏移 + 最长名在 -60° 下的垂直投影 */
function estimateModelAreaHeight(names: string[]): number {
  const longest = names.reduce((m, n) => Math.max(m, n.length), 0);
  // 12px 无衬线约 0.62em/字符；sin(60°) ≈ 0.866
  const textW = Math.max(longest * LABEL_FONT_PX * 0.62, 48);
  const projected = Math.ceil(textW * Math.sin((Math.abs(LABEL_ANGLE) * Math.PI) / 180));
  return Math.max(MODEL_AREA_MIN_H, LABEL_TOP + projected + 12);
}

function formatTokens(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K`;
  return n % 1 === 0 ? String(n) : n.toFixed(1);
}

function formatPrice(n: number): string {
  if (n < 0.01) return `$${n.toFixed(4)}`;
  if (n < 1) return `$${n.toFixed(3)}`;
  return `$${n.toFixed(2)}`;
}

function blendedApiPrice(p: ScorePoint): number | null {
  const inn = p.inputPricePer1m;
  const out = p.outputPricePer1m;
  if (inn == null && out == null) return null;
  if (inn == null) return out;
  if (out == null) return inn;
  return (inn + out) / 2;
}

function buildRows(
  points: ScorePoint[],
  dim: RankChartDim,
  t: (key: string, params?: Record<string, string | number>) => string,
): RankRow[] {
  const rows: RankRow[] = [];
  for (const p of points) {
    let value: number | null = null;
    let display = "—";
    if (dim === "throughput") {
      value = p.throughput;
      if (value != null && value > 0) display = `${value.toFixed(1)} ${t("home.rankUnitTokensPerSec")}`;
    } else if (dim === "tokens") {
      value = p.avgTotalTokens ?? null;
      if (value != null && value > 0) display = formatTokens(value);
    } else if (dim === "apiPrice") {
      value = blendedApiPrice(p);
      if (value != null && value >= 0) display = `${formatPrice(value)} / 1M`;
    } else if (dim === "business") {
      value = domainScoreOf(p.domainScores, "business");
      if (value != null) display = value.toFixed(1);
    } else {
      value = p.compositeScore;
      display = value.toFixed(1);
    }
    if (value == null || !isFinite(value) || value < 0) continue;
    if ((dim === "throughput" || dim === "tokens") && value <= 0) continue;
    rows.push({
      id: String(p.modelId),
      name: p.name,
      vendor: p.vendor,
      value,
      display,
    });
  }
  const asc = dim === "tokens" || dim === "apiPrice";
  rows.sort((a, b) => (asc ? a.value - b.value : b.value - a.value));
  return rows.slice(0, TOP_N);
}

function dimLabel(
  d: RankChartDim,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (d === "throughput") return t("home.rankDimThroughput");
  if (d === "tokens") return t("home.rankDimTokens");
  if (d === "apiPrice") return t("home.rankDimApiPrice");
  if (d === "business") return t("home.rankDimBusiness");
  return t("home.rankDimComposite");
}

function dimCaption(
  d: RankChartDim,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (d === "throughput") return t("home.rankCapThroughput");
  if (d === "tokens") return t("home.rankCapTokens");
  if (d === "apiPrice") return t("home.rankCapApiPrice");
  if (d === "business") return t("home.rankCapBusiness");
  return t("home.rankCapComposite");
}

function VerticalBarChart({
  dim,
  points,
  tokens,
  t,
}: {
  dim: RankChartDim;
  points: ScorePoint[];
  tokens: DesignTokens;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const { fg, fg2, fg3, accent, inputBg, surface3, isDark } = tokens;
  const nestBg = isDark ? surface3 : inputBg;
  const rows = useMemo(() => buildRows(points, dim, t), [points, dim, t]);
  const maxVal = rows.reduce((m, r) => Math.max(m, r.value), 0) || 1;
  const modelAreaH = useMemo(
    () => estimateModelAreaHeight(rows.map((r) => r.name)),
    [rows],
  );
  const labelColor = isDark ? "rgba(255,255,255,0.78)" : "rgba(18,19,22,0.8)";

  return (
    <div
      className="workspace-nested-tile"
      style={{
        background: nestBg,
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div>
        <div
          style={{
            fontFamily: SF_DISPLAY,
            fontSize: 17,
            fontWeight: 600,
            color: fg,
            letterSpacing: "-0.3px",
            lineHeight: 1.2,
          }}
        >
          {dimLabel(dim, t)}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 13,
            color: fg3,
            letterSpacing: "-0.16px",
            marginTop: 4,
          }}
        >
          {dimCaption(dim, t)}
        </div>
      </div>

      {rows.length === 0 ? (
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 13,
            color: fg3,
            padding: "12px 0",
          }}
        >
          {t("home.rankChartsEmpty")}
        </div>
      ) : (
        <div
          style={{
            overflowX: "auto",
            overflowY: "hidden",
            minWidth: 0,
            /* 为末尾斜向标签预留空间，避免被滚动容器裁切 */
            paddingBottom: 8,
            paddingRight: 48,
          }}
        >
          <div
            style={{
              minWidth: Math.max(rows.length * (BAR_MIN_W + BAR_GAP) + 64, 360),
              padding: "0 36px 0 4px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: BAR_GAP,
                height: CHART_H,
                borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}`,
              }}
            >
              {rows.map((row, idx) => {
                const pct = Math.max(8, Math.round((row.value / maxVal) * 100));
                return (
                  <div
                    key={row.id}
                    title={`${idx + 1}. ${row.name} · ${row.vendor} · ${row.display}`}
                    style={{
                      flex: "1 1 0",
                      minWidth: BAR_MIN_W,
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 5,
                    }}
                  >
                    {/* 柱顶：国旗 + 数值（对齐 OpenCompass 柱状图） */}
                      <img
                      src={vendorFlagSrc(row.vendor, row.name)}
                      alt=""
                      width={FLAG_W}
                      height={FLAG_H}
                      style={{
                        width: FLAG_W,
                        height: FLAG_H,
                        objectFit: "cover",
                        borderRadius: 2,
                        boxShadow: isDark
                          ? "0 0 0 1px rgba(255,255,255,0.12)"
                          : "0 0 0 1px rgba(0,0,0,0.08)",
                        display: "block",
                        flexShrink: 0,
                      }}
                    />
                    <div
                      style={{
                        fontFamily: SF_MONO,
                        fontSize: 10,
                        fontWeight: 600,
                        color: fg2,
                        whiteSpace: "nowrap",
                        lineHeight: 1,
                      }}
                    >
                      {row.display}
                    </div>
                    <div
                      style={{
                        width: "62%",
                        maxWidth: 34,
                        height: `${pct}%`,
                        borderRadius: "6px 6px 2px 2px",
                        background: accent,
                        opacity: isDark ? 0.92 : 0.88,
                        transition: "height 0.45s cubic-bezier(0.25, 0.4, 0.25, 1)",
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* 柱底：厂商 Logo + 斜向全名（对齐 OpenCompass modelSlot） */}
            <div
              style={{
                display: "flex",
                gap: BAR_GAP,
                height: modelAreaH,
                alignItems: "stretch",
              }}
            >
              {rows.map((row, idx) => (
                <div
                  key={`model-${row.id}`}
                  style={{
                    flex: "1 1 0",
                    minWidth: BAR_MIN_W,
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    height: modelAreaH,
                    paddingTop: MODEL_SLOT_PAD_TOP,
                    boxSizing: "border-box",
                    overflow: "visible",
                  }}
                >
                  <img
                    src={vendorLogoSrc(row.vendor, row.name)}
                    alt={row.vendor}
                    width={LOGO_SIZE}
                    height={LOGO_SIZE}
                    title={row.vendor}
                    style={{
                      width: LOGO_SIZE,
                      height: LOGO_SIZE,
                      borderRadius: "50%",
                      objectFit: "contain",
                      background: "#fff",
                      boxShadow: isDark
                        ? "0 0 0 1px rgba(255,255,255,0.14)"
                        : "0 0 0 1px rgba(0,0,0,0.08)",
                      display: "block",
                      flexShrink: 0,
                    }}
                  />
                  <span
                    title={`${idx + 1}. ${row.name}`}
                    style={{
                      position: "absolute",
                      top: LABEL_TOP,
                      right: "50%",
                      width: "max-content",
                      maxWidth: "none",
                      overflow: "visible",
                      fontFamily: SF_TEXT,
                      fontSize: LABEL_FONT_PX,
                      fontWeight: 400,
                      lineHeight: `${LABEL_LINE_H}px`,
                      color: labelColor,
                      textAlign: "right",
                      whiteSpace: "nowrap",
                      transform: `rotate(${LABEL_ANGLE}deg)`,
                      transformOrigin: "right top",
                      pointerEvents: "none",
                    }}
                  >
                    {row.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export interface LeaderboardRankChartsProps {
  points: ScorePoint[];
  tokens: DesignTokens;
  t: (key: string, params?: Record<string, string | number>) => string;
}

export default function LeaderboardRankCharts({
  points,
  tokens,
  t,
}: LeaderboardRankChartsProps) {
  const { fg, fg3 } = tokens;

  if (points.length === 0) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div
          style={{
            fontFamily: SF_DISPLAY,
            fontSize: 17,
            fontWeight: 600,
            color: fg,
            letterSpacing: "-0.3px",
            lineHeight: 1.2,
          }}
        >
          {t("home.rankChartsTitle")}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 13,
            color: fg3,
            letterSpacing: "-0.16px",
            marginTop: 4,
          }}
        >
          {t("home.rankChartsSubtitle")}
        </div>
      </div>

      {DIMS.map((dim) => (
        <VerticalBarChart
          key={dim}
          dim={dim}
          points={points}
          tokens={tokens}
          t={t}
        />
      ))}
    </div>
  );
}
