"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useI18n } from "@/context/LocaleContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocaleToggle } from "@/components/LocaleToggle";
import { TOGGLE_ICON_BOX, toggleButtonClass } from "@/components/toggleStyles";
import { LoadingDots } from "@/components/ui/LoadingDots";
import { Modal } from "@heroui/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  evalGraphqlApi,
  PAGE_SIZE,
  userGraphqlApi,
  type DatasetItem,
  type DomainScore,
  type EvalTaskItem,
  type ModelItem,
  type ScoreGraphFilterInput,
  type SampleResult,
  type ScorePoint,
  type TaskReport,
} from "@/api/graphql";
import { AUTH_BASE } from "@/components/auth/constants";
import LeaderboardOverview from "@/components/leaderboard/LeaderboardOverview";
import { scopeGroup } from "@/components/leaderboard/scopeGroup";
import {
  AccessBadge,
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
import { getTokens, SF_DISPLAY, SF_TEXT, SF_MONO } from "@/utils/tokens";
import { vendorBrandColor } from "@/utils/vendorLogos";
import { accessI18nKey, domainI18nKey } from "@/utils/domainLabels";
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
const ERROR_COLOR = "#dc2626";

const TAB_KEYS = ["leaderboard", "graph", "datasets", "models", "tasks"] as const;

type TabKey = (typeof TAB_KEYS)[number];

const ACCESS_TYPES = ["api", "opensource", "selfhost"];
const BACKENDS = ["vllm", "trtllm", "tgi", "api"];
const TASK_STATUSES = ["Pending", "Running", "Paused", "Done", "Failed"];

/** 数据语义色（非 UI 强调色）：略降饱和，暗/亮底都更易读 */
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

/** Wide sample table with mouse-wheel → horizontal scroll. */
function SampleResultsScrollTable({
  samples,
  divider,
  inputBg,
  fg,
  fg2,
  fg3,
  error,
}: {
  samples: SampleResult[];
  divider: string;
  inputBg: string;
  fg: string;
  fg2: string;
  fg3: string;
  error: string;
}) {
  const thStyle: React.CSSProperties = {
    padding: "12px 12px",
    fontWeight: 600,
    verticalAlign: "bottom",
    wordBreak: "break-word",
    lineHeight: 1.35,
  };
  const tdStyle: React.CSSProperties = {
    padding: "12px 12px",
    verticalAlign: "top",
    wordBreak: "break-word",
    overflowWrap: "anywhere",
    lineHeight: 1.5,
  };

  return (
    <div
      className="workspace-nested-tile"
      style={{
        overflowX: "hidden",
        overflowY: "auto",
        maxWidth: "100%",
        width: "100%",
        maxHeight: "min(420px, 46vh)",
        borderRadius: 12,
        background: inputBg,
      }}
    >
      <table
        style={{
          width: "100%",
          tableLayout: "fixed",
          borderCollapse: "collapse",
          fontFamily: SF_TEXT,
          fontSize: "13px",
          letterSpacing: "-0.1px",
        }}
      >
        <colgroup>
          <col style={{ width: "10%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "8%" }} />
          <col style={{ width: "42%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "10%" }} />
        </colgroup>
        <thead>
          <tr style={{ color: fg3, textAlign: "left", background: inputBg }}>
            <th style={thStyle}>样本</th>
            <th style={thStyle}>业务模块</th>
            <th style={thStyle}>得分</th>
            <th style={thStyle}>状态</th>
            <th style={thStyle}>回答</th>
            <th style={thStyle}>延迟</th>
            <th style={thStyle}>Tokens</th>
          </tr>
        </thead>
        <tbody>
          {samples.map((sample) => (
            <tr key={sample.sampleId} style={{ borderTop: `1px solid ${divider}`, color: fg2 }}>
              <td style={{ ...tdStyle, fontFamily: SF_MONO }}>{sample.sampleId}</td>
              <td style={tdStyle}>{sample.businessModule || "—"}</td>
              <td
                style={{
                  ...tdStyle,
                  color: sample.scoreStatus === "pass" ? fg : error,
                  fontWeight: 600,
                  fontFamily: SF_MONO,
                }}
              >
                {sample.score.toFixed(1)}
              </td>
              <td style={tdStyle}>{sample.scoreStatus}</td>
              <td style={tdStyle} title={sample.answer}>
                {sample.answer}
              </td>
              <td style={{ ...tdStyle, fontFamily: SF_MONO }}>
                {sample.latencyMs == null ? "—" : `${sample.latencyMs.toFixed(0)}ms`}
              </td>
              <td style={{ ...tdStyle, fontFamily: SF_MONO }}>
                {sample.totalTokens == null ? "—" : sample.totalTokens}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


/** STANDARD-UI 仪表盘密度：8px 网格 + 光学字号阶梯（略紧于营销页） */
const SPACE = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
} as const;
/** 面板内边距（卡片 / 侧栏内容）— STANDARD-UI 工作台 24px */
const PANEL_PAD = `${SPACE[6]}px`;
/** 模块纵向间距 */
const SECTION_GAP = SPACE[5];
/** 卡片网格间距 */
const GRID_GAP = SPACE[4];
const PANEL_RADIUS = 12;
const TYPE = {
  displaySm: { fontSize: "21px", letterSpacing: "0.23px", lineHeight: 1.19 },
  title: { fontSize: "15px", letterSpacing: "-0.3px", lineHeight: 1.25 },
  body: { fontSize: "14px", letterSpacing: "-0.22px", lineHeight: 1.43 },
  caption: { fontSize: "13px", letterSpacing: "-0.16px", lineHeight: 1.4 },
  label: { fontSize: "12px", letterSpacing: "-0.12px", lineHeight: 1.33 },
  micro: { fontSize: "11px", letterSpacing: "-0.08px", lineHeight: 1.3 },
} as const;

const GRAPH_LEFT_DEFAULT = 220;
const GRAPH_RIGHT_DEFAULT = 280;
const GRAPH_LEFT_MIN = 176;
const GRAPH_LEFT_MAX = 360;
const GRAPH_RIGHT_MIN = 220;
const GRAPH_RIGHT_MAX = 440;
const GRAPH_WIDTHS_KEY = "id009-graph-panel-widths";
const TAG_SIDEBAR_DEFAULT = 240;
const TAG_SIDEBAR_MIN = 176;
const TAG_SIDEBAR_MAX = 360;
const TAG_SIDEBAR_WIDTH_KEY = "id009-tag-sidebar-width";

const Card = ({
  children,
  className = "",
  bg,
  shadow,
  border,
  style,
  noPadding,
  lift = true,
}: {
  children: React.ReactNode;
  className?: string;
  bg: string;
  /** L1 抬升阴影；默认使用调用方传入或由 lift 类接管 */
  shadow?: string;
  border?: string;
  style?: React.CSSProperties;
  noPadding?: boolean;
  /** STANDARD-UI §6 Subtle Lift：工作台面板默认抬起 */
  lift?: boolean;
}) => (
  <div
    className={`overflow-hidden ${lift ? "workspace-panel" : ""} ${className}`}
    style={{
      background: bg,
      boxShadow: shadow ?? (lift ? undefined : "none"),
      border: border || "none",
      borderRadius: PANEL_RADIUS,
      ...style,
    }}
  >
    {noPadding ? children : <div style={{ padding: PANEL_PAD }}>{children}</div>}
  </div>
);

const PillButton = ({
  children,
  onClick,
  disabled,
  primary,
  fg,
  fg3,
  accent,
  accentFg,
  divider,
  small,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  primary?: boolean;
  fg: string;
  fg3: string;
  accent: string;
  accentFg: string;
  divider: string;
  small?: boolean;
  type?: "button" | "submit" | "reset";
}) => (
  <button
    type={type}
    onClick={onClick}
    disabled={disabled}
    data-primary={primary ? "true" : undefined}
    className="workspace-pill workspace-focusable disabled:opacity-40 disabled:cursor-not-allowed"
    style={{
      fontFamily: SF_TEXT,
      fontSize: small ? TYPE.label.fontSize : TYPE.body.fontSize,
      fontWeight: primary ? 600 : 500,
      letterSpacing: small ? TYPE.label.letterSpacing : TYPE.body.letterSpacing,
      background: primary ? accent : "transparent",
      color: primary ? accentFg : fg,
      border: primary ? "none" : `1px solid ${accent}`,
      borderRadius: "980px",
      padding: small ? "5px 12px" : "7px 16px",
      cursor: disabled ? "not-allowed" : "pointer",
      whiteSpace: "nowrap",
      minHeight: small ? 30 : 36,
      lineHeight: 1.25,
    }}
  >
    {children}
  </button>
);

const EmptyState = ({
  icon,
  children,
  style,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) => (
  <div className="workspace-empty" style={style}>
    <div className="workspace-empty-icon" aria-hidden>
      {icon}
    </div>
    <div>{children}</div>
  </div>
);

const TAB_ICONS: Record<TabKey, React.ReactNode> = {
  leaderboard: (
    <svg className="nav-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 20V10M12 20V4M16 20v-6" />
    </svg>
  ),
  graph: (
    <svg className="nav-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="6" cy="16" r="2.2" />
      <circle cx="12" cy="8" r="2.2" />
      <circle cx="18" cy="12" r="2.2" />
      <path d="M8 15l3.2-5.5M14 9.5l3.2 2" />
    </svg>
  ),
  tasks: (
    <svg className="nav-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4.5 6.5l1 1 2-2M4.5 12.5l1 1 2-2M4.5 18.5l1 1 2-2" />
    </svg>
  ),
  models: (
    <svg className="nav-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  ),
  datasets: (
    <svg className="nav-tab-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <ellipse cx="12" cy="6" rx="7" ry="2.5" />
      <path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6" />
      <path d="M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
    </svg>
  ),
};

/** 评分图谱三栏之间的拖拽分隔条 */
const ColResizeHandle = ({
  onMouseDown,
  divider,
  accent,
  label,
}: {
  onMouseDown: (e: React.MouseEvent) => void;
  divider: string;
  accent: string;
  label: string;
}) => (
  <div
    role="separator"
    aria-orientation="vertical"
    aria-label={label}
    title={label}
    onMouseDown={onMouseDown}
    className="group shrink-0"
    style={{
      width: 10,
      margin: "0 -1px",
      cursor: "col-resize",
      touchAction: "none",
      display: "flex",
      alignItems: "stretch",
      justifyContent: "center",
      zIndex: 2,
    }}
  >
    <div
      className="transition-all duration-200 opacity-35 group-hover:opacity-100 group-active:opacity-100 group-hover:w-[3px]"
      style={{
        width: 2,
        margin: "16px 0",
        borderRadius: 2,
        background: divider,
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.background = accent;
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.background = divider;
      }}
    />
  </div>
);

const Badge = ({
  children,
  bg,
  color,
  border,
  mono,
}: {
  children: React.ReactNode;
  bg: string;
  color: string;
  border?: string;
  mono?: boolean;
}) => (
  <span
    className="inline-flex items-center"
    style={{
      fontFamily: mono ? SF_MONO : SF_TEXT,
      fontSize: TYPE.label.fontSize,
      fontWeight: 600,
      letterSpacing: "0.04em",
      color,
      background: bg,
      border: border ? `1px solid ${border}` : "none",
      borderRadius: "980px",
      padding: "4px 10px",
      whiteSpace: "nowrap",
      lineHeight: TYPE.label.lineHeight,
    }}
  >
    {children}
  </span>
);

const FieldLabel = ({ children, color }: { children: React.ReactNode; color: string }) => (
  <div
    style={{
      fontFamily: SF_TEXT,
      fontSize: TYPE.label.fontSize,
      fontWeight: 600,
      letterSpacing: "0.04em",
      textTransform: "uppercase",
      color,
      marginBottom: `${SPACE[2]}px`,
      lineHeight: TYPE.label.lineHeight,
    }}
  >
    {children}
  </div>
);

const PaginationBar = ({
  page,
  pageSize,
  total,
  onChange,
  fg,
  fg3,
  accent,
  accentFg,
  divider,
  prevLabel,
  nextLabel,
  summary,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  fg: string;
  fg3: string;
  accent: string;
  accentFg: string;
  divider: string;
  prevLabel: string;
  nextLabel: string;
  summary: string;
}) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return total > 0 ? (
      <div
        className="workspace-pagination"
        style={{ fontFamily: SF_TEXT, fontSize: 13, color: fg3, letterSpacing: "-0.16px" }}
      >
        {summary}
      </div>
    ) : null;
  }
  return (
    <div className="workspace-pagination flex items-center justify-between flex-wrap gap-3">
      <span style={{ fontFamily: SF_TEXT, fontSize: 13, color: fg3, letterSpacing: "-0.16px" }}>
        {summary}
      </span>
      <div className="flex items-center gap-2">
        <PillButton
          small
          fg={fg}
          fg3={fg3}
          accent={accent}
          accentFg={accentFg}
          divider={divider}
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          {prevLabel}
        </PillButton>
        <span style={{ fontFamily: SF_MONO, fontSize: 12, color: fg, letterSpacing: "-0.12px" }}>
          {page} / {totalPages}
        </span>
        <PillButton
          small
          fg={fg}
          fg3={fg3}
          accent={accent}
          accentFg={accentFg}
          divider={divider}
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          {nextLabel}
        </PillButton>
      </div>
    </div>
  );
};

const inputBaseStyle = (
  fg: string,
  inputBg: string,
  inputBorder: string,
): React.CSSProperties => ({
  fontFamily: SF_TEXT,
  fontSize: TYPE.body.fontSize,
  letterSpacing: TYPE.body.letterSpacing,
  lineHeight: TYPE.body.lineHeight,
  color: fg,
  backgroundColor: inputBg,
  border: `1px solid ${inputBorder}`,
  borderRadius: 11,
  padding: "8px 12px",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
  minHeight: 36,
});

const inputClassName = "workspace-input workspace-focusable";

const DomainScoreBar = ({
  ds,
  fg,
  fg2,
  fg3,
  divider,
  label,
}: {
  ds: DomainScore;
  fg: string;
  fg2: string;
  fg3: string;
  divider: string;
  label?: string;
}) => (
  <div>
    <div className="flex items-center justify-between" style={{ marginBottom: "4px" }}>
      <span style={{ fontFamily: SF_TEXT, fontSize: "14px", color: fg2, letterSpacing: "-0.22px" }}>
        {label || ds.domain}
      </span>
      <span style={{ fontFamily: SF_MONO, fontSize: "12px", color: fg, fontWeight: 600 }}>
        {ds.score.toFixed(1)}
      </span>
    </div>
    <div
      style={{
        height: "4px",
        borderRadius: "2px",
        background: divider,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: "100%",
          width: `${Math.max(0, Math.min(100, ds.score))}%`,
          background: fg,
          borderRadius: "2px",
          transition: "width 0.45s cubic-bezier(0.25,0.4,0.25,1)",
        }}
      />
    </div>
  </div>
);


export default function Home() {
  const router = useRouter();
  const { theme } = useTheme();
  const { t: tx } = useI18n();
  const isDark = theme === "dark";

  const t = getTokens(isDark);
  const {
    bg,
    fg,
    fg2,
    fg3,
    fg4,
    card,
    surface1,
    surface3,
    inputBg,
    inputBorder,
    divider,
    shadow,
    accent,
    accentFg,
    badgeBg,
    error,
    errorBg,
    errorBorder,
    pareto,
  } = t;
  const panelBg = isDark ? surface1 : card;
  const nestBg = isDark ? surface3 : inputBg;
  const bubbleRing = isDark ? BUBBLE_RING_DARK : BUBBLE_RING_LIGHT;

  const [activeTab, setActiveTab] = useState<TabKey>("leaderboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [datasetQuery, setDatasetQuery] = useState("");
  const [datasetTagSel, setDatasetTagSel] = useState(emptyDatasetTagSelection);
  const [datasetSort, setDatasetSort] = useState<"name" | "samples" | "domain">("name");
  const [datasetDetail, setDatasetDetail] = useState<DatasetItem | null>(null);
  const [lbSort, setLbSort] = useState<LeaderboardSort>("score");
  const [lbVendor, setLbVendor] = useState("");
  const [lbAccess, setLbAccess] = useState("");
  const [lbFrontier, setLbFrontier] = useState("");
  const [lbDimension, setLbDimension] = useState("");
  const [lbQuery, setLbQuery] = useState("");
  const [showTagSidebar, setShowTagSidebar] = useState(false);
  const [tagSidebarWidth, setTagSidebarWidth] = useState(TAG_SIDEBAR_DEFAULT);
  const tagSidebarWidthRef = useRef(TAG_SIDEBAR_DEFAULT);
  const tagSidebarDragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const tabs = useMemo(
    () => [
      { key: "leaderboard" as const, label: tx("home.tabLeaderboard") },
      { key: "graph" as const, label: tx("home.tabGraph") },
      { key: "datasets" as const, label: tx("home.tabDatasets") },
      { key: "models" as const, label: tx("home.tabModels") },
      { key: "tasks" as const, label: tx("home.tabTasks") },
    ],
    [tx],
  );
  const [userEmail, setUserEmail] = useState("");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);
  const [graphLeftWidth, setGraphLeftWidth] = useState(GRAPH_LEFT_DEFAULT);
  const [graphRightWidth, setGraphRightWidth] = useState(GRAPH_RIGHT_DEFAULT);
  const graphDragRef = useRef<{
    side: "left" | "right";
    startX: number;
    startWidth: number;
  } | null>(null);
  const graphWidthsRef = useRef({ left: GRAPH_LEFT_DEFAULT, right: GRAPH_RIGHT_DEFAULT });

  useEffect(() => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const u = JSON.parse(raw);
        if (u?.email) setUserEmail(u.email);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(GRAPH_WIDTHS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { left?: number; right?: number };
      if (typeof parsed.left === "number") {
        const left = Math.min(GRAPH_LEFT_MAX, Math.max(GRAPH_LEFT_MIN, parsed.left));
        setGraphLeftWidth(left);
        graphWidthsRef.current.left = left;
      }
      if (typeof parsed.right === "number") {
        const right = Math.min(GRAPH_RIGHT_MAX, Math.max(GRAPH_RIGHT_MIN, parsed.right));
        setGraphRightWidth(right);
        graphWidthsRef.current.right = right;
      }
    } catch {}
    try {
      const raw = localStorage.getItem(TAG_SIDEBAR_WIDTH_KEY);
      if (!raw) return;
      const n = Number(raw);
      if (!Number.isFinite(n)) return;
      const w = Math.min(TAG_SIDEBAR_MAX, Math.max(TAG_SIDEBAR_MIN, n));
      setTagSidebarWidth(w);
      tagSidebarWidthRef.current = w;
    } catch {}
  }, []);

  useEffect(() => {
    const clampSidebarsToViewport = (vw: number) => {
      // 侧栏宽度相对视口封顶，避免中等宽度桌面被固定 px 撑出横向滚动
      const maxTag = Math.min(TAG_SIDEBAR_MAX, Math.max(TAG_SIDEBAR_MIN, Math.floor(vw * 0.26)));
      const maxLeft = Math.min(GRAPH_LEFT_MAX, Math.max(GRAPH_LEFT_MIN, Math.floor(vw * 0.26)));
      const maxRight = Math.min(GRAPH_RIGHT_MAX, Math.max(GRAPH_RIGHT_MIN, Math.floor(vw * 0.3)));
      setTagSidebarWidth((w) => {
        const next = Math.min(w, maxTag);
        tagSidebarWidthRef.current = next;
        return next;
      });
      setGraphLeftWidth((w) => {
        const next = Math.min(w, maxLeft);
        graphWidthsRef.current.left = next;
        return next;
      });
      setGraphRightWidth((w) => {
        const next = Math.min(w, maxRight);
        graphWidthsRef.current.right = next;
        return next;
      });
    };

    const check = () => {
      const vw = window.innerWidth;
      const narrow = vw < 1024;
      setIsNarrow(narrow);
      if (!narrow) {
        setMobileNavOpen(false);
        clampSidebarsToViewport(vw);
      }
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const graphDrag = graphDragRef.current;
      if (graphDrag) {
        if (graphDrag.side === "left") {
          const next = Math.min(
            GRAPH_LEFT_MAX,
            Math.max(GRAPH_LEFT_MIN, graphDrag.startWidth + (e.clientX - graphDrag.startX)),
          );
          graphWidthsRef.current.left = next;
          setGraphLeftWidth(next);
        } else {
          const next = Math.min(
            GRAPH_RIGHT_MAX,
            Math.max(GRAPH_RIGHT_MIN, graphDrag.startWidth - (e.clientX - graphDrag.startX)),
          );
          graphWidthsRef.current.right = next;
          setGraphRightWidth(next);
        }
        return;
      }
      const tagDrag = tagSidebarDragRef.current;
      if (tagDrag) {
        const next = Math.min(
          TAG_SIDEBAR_MAX,
          Math.max(TAG_SIDEBAR_MIN, tagDrag.startWidth + (e.clientX - tagDrag.startX)),
        );
        tagSidebarWidthRef.current = next;
        setTagSidebarWidth(next);
      }
    };
    const onUp = () => {
      if (graphDragRef.current) {
        graphDragRef.current = null;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        try {
          localStorage.setItem(
            GRAPH_WIDTHS_KEY,
            JSON.stringify({
              left: graphWidthsRef.current.left,
              right: graphWidthsRef.current.right,
            }),
          );
        } catch {}
        return;
      }
      if (tagSidebarDragRef.current) {
        tagSidebarDragRef.current = null;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        try {
          localStorage.setItem(TAG_SIDEBAR_WIDTH_KEY, String(tagSidebarWidthRef.current));
        } catch {}
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const beginGraphResize = useCallback((side: "left" | "right") => (e: React.MouseEvent) => {
    e.preventDefault();
    graphDragRef.current = {
      side,
      startX: e.clientX,
      startWidth: side === "left" ? graphWidthsRef.current.left : graphWidthsRef.current.right,
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  const beginTagSidebarResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    tagSidebarDragRef.current = {
      startX: e.clientX,
      startWidth: tagSidebarWidthRef.current,
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  const handleLogout = useCallback(async () => {
    setShowLogoutConfirm(false);
    try {
      await userGraphqlApi.logout();
    } catch {}
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push(`${AUTH_BASE}/login`);
  }, [router]);

  const [graphData, setGraphData] = useState<{
    points: ScorePoint[];
    frontier: { x: number; y: number }[];
    vendors: string[];
    todayBestName?: string | null;
  }>({ points: [], frontier: [], vendors: [], todayBestName: null });
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphError, setGraphError] = useState("");
  const [filterVendors, setFilterVendors] = useState<string[]>([]);
  const [filterAccessType, setFilterAccessType] = useState("");
  const [filterBackend, setFilterBackend] = useState("");
  const [filterMinScore, setFilterMinScore] = useState("");
  const [filterMaxCost, setFilterMaxCost] = useState("");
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
  const [hoverPoint, setHoverPoint] = useState<{ point: ScorePoint; cx: number; cy: number } | null>(null);
  const [compareList, setCompareList] = useState<ScorePoint[]>([]);
  const [compareNotice, setCompareNotice] = useState("");
  const [showCompare, setShowCompare] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const canvasResizeRef = useRef<ResizeObserver | null>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 720, h: 480 });

  const observeCanvas = useCallback((el: HTMLDivElement | null) => {
    if (canvasResizeRef.current) {
      canvasResizeRef.current.disconnect();
      canvasResizeRef.current = null;
    }
    if (el) {
      const ro = new ResizeObserver((entries) => {
        const rect = entries[0].contentRect;
        setCanvasSize({ w: Math.max(320, rect.width), h: Math.max(320, rect.height) });
      });
      ro.observe(el);
      canvasResizeRef.current = ro;
    }
  }, []);

  const loadGraph = useCallback(async (filter?: ScoreGraphFilterInput) => {
    setGraphLoading(true);
    setGraphError("");
    try {
      const r = await evalGraphqlApi.getScoreCostGraph(filter);
      setGraphData(r.scoreCostGraph);
    } catch (e: any) {
      setGraphError(e.message || tx("common.loadingFailed"));
    } finally {
      setGraphLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "graph" || activeTab === "leaderboard") {
      void loadGraph();
    }
  }, [activeTab, loadGraph]);

  useEffect(() => {
    return () => {
      if (canvasResizeRef.current) {
        canvasResizeRef.current.disconnect();
        canvasResizeRef.current = null;
      }
    };
  }, []);

  const applyFilter = useCallback(() => {
    const filter: ScoreGraphFilterInput = {};
    if (filterVendors.length > 0) filter.vendors = filterVendors;
    if (filterAccessType) filter.accessType = filterAccessType;
    if (filterBackend) filter.backend = filterBackend;
    if (filterMinScore.trim()) {
      const n = parseFloat(filterMinScore);
      if (!isNaN(n)) filter.minScore = n;
    }
    if (filterMaxCost.trim()) {
      const n = parseFloat(filterMaxCost);
      if (!isNaN(n)) filter.maxCost = n;
    }
    void loadGraph(filter);
  }, [filterVendors, filterAccessType, filterBackend, filterMinScore, filterMaxCost, loadGraph]);

  const resetFilter = useCallback(() => {
    setFilterVendors([]);
    setFilterAccessType("");
    setFilterBackend("");
    setFilterMinScore("");
    setFilterMaxCost("");
    void loadGraph();
  }, [loadGraph]);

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
    const ML = 56;
    const MR = 24;
    const MT = 24;
    const MB = 52;
    const plotW = W - ML - MR;
    const plotH = H - MT - MB;

    if (points.length === 0) {
      return { W, H, ML, MR, MT, MB, plotW, plotH, xMin: 0, xMax: 1, yMin: 0, yMax: 100, logMin: 0, logMax: 1, xTicks: [] as number[], yTicks: [] as number[], toX: (_c: number) => 0, toY: (_s: number) => 0, seriesLines: [] as { pts: { x: number; y: number }[]; vendor: string }[], frontierPts: [] as { x: number; y: number }[] };
    }

    const costs = points.map((p) => p.costPerTask);
    const scores = points.map((p) => p.compositeScore);
    let cMin = Math.min(...costs);
    let cMax = Math.max(...costs);
    if (cMax <= cMin) cMax = cMin * 10;

    let sMin = Math.min(...scores);
    let sMax = Math.max(...scores);
    if (sMax <= sMin) {
      sMax = sMin + 10;
    }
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
        seriesLines.push({ pts: sorted.map((p) => ({ x: toX(p.costPerTask), y: toY(p.compositeScore) })), vendor: g[0].vendor });
      }
    }

    const frontierPts = [...frontier]
      .sort((a, b) => a.x - b.x)
      .map((f) => ({ x: toX(f.x), y: toY(f.y) }));

    return { W, H, ML, MR, MT, MB, plotW, plotH, xMin: cMin, xMax: cMax, yMin, yMax, logMin, logMax, xTicks, yTicks, toX, toY, seriesLines, frontierPts };
  }, [plotted, graphData.frontier, canvasSize]);

  const addToCompare = useCallback(
    (p: ScorePoint) => {
      if (compareList.some((x) => x.modelId === p.modelId)) return;
      if (compareList.length >= 4) {
        setCompareNotice(tx("home.maxCompare"));
        return;
      }
      setCompareNotice("");
      setCompareList([...compareList, p]);
    },
    [compareList, tx],
  );
  const removeFromCompare = useCallback((modelId: string) => {
    setCompareNotice("");
    setCompareList((prev) => prev.filter((x) => x.modelId !== modelId));
  }, []);
  const toggleCompare = useCallback(
    (p: ScorePoint) => {
      if (compareList.some((x) => String(x.modelId) === String(p.modelId))) {
        removeFromCompare(p.modelId);
        return;
      }
      addToCompare(p);
    },
    [compareList, addToCompare, removeFromCompare],
  );

  const compareDomains = useMemo(() => {
    const names: string[] = [];
    for (const p of compareList) {
      for (const d of p.domainScores) {
        if (!names.includes(d.domain)) names.push(d.domain);
      }
    }
    return names;
  }, [compareList]);

  const [tasks, setTasks] = useState<EvalTaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("");
  const [taskSort, setTaskSort] = useState<{
    key: "taskUid" | "name" | "model";
    dir: "asc" | "desc";
  }>({ key: "name", dir: "asc" });
  const [tasksPage, setTasksPage] = useState(1);
  const [tasksTotal, setTasksTotal] = useState(0);
  const [actionMessage, setActionMessage] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const toggleTaskSort = useCallback((key: "taskUid" | "name" | "model") => {
    setTasksPage(1);
    setTaskSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "taskUid" ? "desc" : "asc" },
    );
  }, []);

  const loadTasks = useCallback(async (status?: string, page = tasksPage) => {
    setTasksLoading(true);
    setTasksError("");
    try {
      const r = await evalGraphqlApi.listTasks({
        status: status || undefined,
        page,
        pageSize: PAGE_SIZE,
        sortBy: taskSort.key,
        sortDir: taskSort.dir,
      });
      setTasks(r.tasks.items);
      setTasksTotal(r.tasks.total);
      setTasksPage(r.tasks.page);
    } catch (e: any) {
      setTasksError(e.message || tx("common.loadingFailed"));
    } finally {
      setTasksLoading(false);
    }
  }, [tasksPage, taskSort.key, taskSort.dir]);

  useEffect(() => {
    if (activeTab === "tasks") {
      void loadTasks(taskStatusFilter || undefined, tasksPage);
    }
  }, [activeTab, taskStatusFilter, tasksPage, taskSort.key, taskSort.dir, loadTasks]);

  const hasActiveTask = tasks.some((tk) => tk.status === "Pending" || tk.status === "Running");

  useEffect(() => {
    if (activeTab === "tasks" && hasActiveTask) {
      pollRef.current = setInterval(() => {
        void loadTasks(taskStatusFilter || undefined);
      }, 2000);
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [activeTab, hasActiveTask, taskStatusFilter, loadTasks]);

  const [showCreateTask, setShowCreateTask] = useState(false);
  const [ctName, setCtName] = useState("");
  const [ctModelId, setCtModelId] = useState<number | "">("");
  const [ctDatasetIds, setCtDatasetIds] = useState<number[]>([]);
  const [ctBackend, setCtBackend] = useState("api");
  const [ctTemperature, setCtTemperature] = useState("0");
  const [ctMaxTokens, setCtMaxTokens] = useState("2048");
  const [ctSubmitting, setCtSubmitting] = useState(false);
  const [ctError, setCtError] = useState("");
  const [ctModels, setCtModels] = useState<ModelItem[]>([]);
  const [ctDatasets, setCtDatasets] = useState<DatasetItem[]>([]);
  const [ctLoadingData, setCtLoadingData] = useState(false);

  const openCreateTask = useCallback(async (pref?: { datasetId?: number; modelId?: number | string }) => {
    setShowCreateTask(true);
    setCtError("");
    setCtName("");
    setCtModelId(pref?.modelId != null && pref.modelId !== "" ? Number(pref.modelId) : "");
    setCtDatasetIds(pref?.datasetId != null ? [Number(pref.datasetId)] : []);
    setCtBackend("api");
    setCtTemperature("0");
    setCtMaxTokens("2048");
    setCtLoadingData(true);
    try {
      const [m, d] = await Promise.all([
        evalGraphqlApi.listModels({ page: 1, pageSize: 500 }),
        evalGraphqlApi.listDatasets({ page: 1, pageSize: 500 }),
      ]);
      setCtModels(m.models.items);
      setCtDatasets(d.datasets.items);
      if (pref?.modelId != null && pref.modelId !== "") {
        setCtModelId(Number(pref.modelId));
      } else if (m.models.items.length > 0) {
        setCtModelId(m.models.items[0].id);
      }
      if (pref?.datasetId != null) {
        setCtDatasetIds([Number(pref.datasetId)]);
      }
    } catch (e: any) {
      setCtError(e.message || tx("home.loadModelsDatasetsFailed"));
    } finally {
      setCtLoadingData(false);
    }
  }, [tx]);

  const submitCreateTask = useCallback(async () => {
    setCtError("");
    if (!ctName.trim()) {
      setCtError(tx("home.needTaskName"));
      return;
    }
    if (!ctModelId) {
      setCtError(tx("home.needModel"));
      return;
    }
    if (ctDatasetIds.length === 0) {
      setCtError(tx("home.needDataset"));
      return;
    }
    const temp = parseFloat(ctTemperature);
    const mt = parseInt(ctMaxTokens, 10);
    if (isNaN(temp) || temp < 0 || temp > 2) {
      setCtError(tx("home.tempRange"));
      return;
    }
    if (isNaN(mt) || mt <= 0) {
      setCtError(tx("home.maxTokensPositive"));
      return;
    }
    setCtSubmitting(true);
    try {
      const r = await evalGraphqlApi.createTask({
        name: ctName.trim(),
        modelId: Number(ctModelId),
        datasetIds: ctDatasetIds.map((id) => Number(id)),
        backend: ctBackend,
        temperature: temp,
        maxTokens: mt,
      });
      if (!r.createTask.success) {
        setCtError(r.createTask.message || tx("home.createFailed"));
        return;
      }
      setShowCreateTask(false);
      setActionMessage(tx("home.taskCreated"));
      setTimeout(() => setActionMessage(""), 4000);
      void loadTasks(taskStatusFilter || undefined);
    } catch (e: any) {
      setCtError(e.message || tx("home.createFailed"));
    } finally {
      setCtSubmitting(false);
    }
  }, [ctName, ctModelId, ctDatasetIds, ctBackend, ctTemperature, ctMaxTokens, loadTasks, taskStatusFilter]);

  const [reportTaskUid, setReportTaskUid] = useState<string | null>(null);
  const [report, setReport] = useState<TaskReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");

  const openReport = useCallback(async (taskUid: string) => {
    setReportTaskUid(taskUid);
    setReport(null);
    setReportError("");
    setReportLoading(true);
    try {
      const r = await evalGraphqlApi.getTaskReport(taskUid);
      setReport(r.taskReport);
    } catch (e: any) {
      setReportError(e.message || tx("home.loadReportFailed"));
    } finally {
      setReportLoading(false);
    }
  }, []);

  const taskAction = useCallback(
    async (taskUid: string, kind: "pause" | "resume" | "delete") => {
      setActionMessage("");
      try {
        if (kind === "pause") {
          const r = await evalGraphqlApi.pauseTask(taskUid);
          setActionMessage(r.pauseTask?.message || tx("home.paused"));
        } else if (kind === "resume") {
          const r = await evalGraphqlApi.resumeTask(taskUid);
          setActionMessage(r.resumeTask?.message || tx("home.resumed"));
        } else {
          const r = await evalGraphqlApi.deleteTask(taskUid);
          if (!r.deleteTask?.success) {
            setActionMessage(r.deleteTask?.message || tx("home.deleteFailed"));
          } else {
            setActionMessage(r.deleteTask.message || tx("home.deleted"));
            if (reportTaskUid === taskUid) setReportTaskUid(null);
          }
        }
        void loadTasks(taskStatusFilter || undefined);
      } catch (e: any) {
        setActionMessage(e.message || tx("home.opFailed"));
      }
      setTimeout(() => setActionMessage(""), 4000);
    },
    [loadTasks, taskStatusFilter, reportTaskUid],
  );

  const [models, setModels] = useState<ModelItem[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState("");
  const [modelsNotice, setModelsNotice] = useState("");
  const [modelsPage, setModelsPage] = useState(1);
  const [modelsTotal, setModelsTotal] = useState(0);
  const [mfName, setMfName] = useState("");
  const [mfVendor, setMfVendor] = useState("");
  const [mfSeries, setMfSeries] = useState("");
  const [mfModelName, setMfModelName] = useState("");
  const [modelsFilter, setModelsFilter] = useState<{
    name?: string;
    vendor?: string;
    series?: string;
    modelName?: string;
  }>({});
  const modelsFilterRef = useRef(modelsFilter);
  modelsFilterRef.current = modelsFilter;
  const modelsPageRef = useRef(modelsPage);
  modelsPageRef.current = modelsPage;

  const modelsFilterActive = Boolean(
    modelsFilter.name || modelsFilter.vendor || modelsFilter.series || modelsFilter.modelName,
  );

  const loadModels = useCallback(async (
    filter?: {
      name?: string;
      vendor?: string;
      series?: string;
      modelName?: string;
    },
    page?: number,
  ) => {
    const f = filter ?? modelsFilterRef.current;
    const p = page ?? modelsPageRef.current;
    setModelsLoading(true);
    setModelsError("");
    try {
      const r = await evalGraphqlApi.listModels({
        name: f.name || undefined,
        vendor: f.vendor || undefined,
        series: f.series || undefined,
        modelName: f.modelName || undefined,
        page: p,
        pageSize: PAGE_SIZE,
      });
      setModels(r.models.items);
      setModelsTotal(r.models.total);
      setModelsPage(r.models.page);
    } catch (e: any) {
      setModelsError(e.message || tx("common.loadingFailed"));
    } finally {
      setModelsLoading(false);
    }
  }, []);

  const applyModelsFilter = useCallback(() => {
    const next = {
      name: mfName.trim() || undefined,
      vendor: mfVendor.trim() || undefined,
      series: mfSeries.trim() || undefined,
      modelName: mfModelName.trim() || undefined,
    };
    setModelsFilter(next);
    setModelsPage(1);
    void loadModels(next, 1);
  }, [mfName, mfVendor, mfSeries, mfModelName, loadModels]);

  const resetModelsFilter = useCallback(() => {
    setMfName("");
    setMfVendor("");
    setMfSeries("");
    setMfModelName("");
    const next = {};
    setModelsFilter(next);
    setModelsPage(1);
    void loadModels(next, 1);
  }, [loadModels]);

  const deleteModel = useCallback(
    async (modelId: number) => {
      setModelsNotice("");
      setModelsError("");
      try {
        const r = await evalGraphqlApi.deleteModel(modelId);
        if (!r.deleteModel?.success) {
          setModelsNotice(r.deleteModel?.message || tx("home.deleteModelFailed"));
        } else {
          setModelsNotice(r.deleteModel.message || tx("home.modelDeleted"));
          setCompareList((prev) => prev.filter((p) => Number(p.modelId) !== modelId));
          if (selectedPoint != null && Number(selectedPoint.modelId) === modelId) {
            setSelectedPoint(null);
          }
          void loadModels();
          void loadTasks(taskStatusFilter || undefined);
          void loadGraph();
        }
      } catch (e: any) {
        setModelsNotice(e.message || tx("home.opFailed"));
      }
      setTimeout(() => setModelsNotice(""), 4000);
    },
    [loadModels, loadTasks, loadGraph, taskStatusFilter, selectedPoint],
  );

  useEffect(() => {
    if (activeTab === "models") {
      void loadModels();
    }
  }, [activeTab, loadModels]);

  const [showRegisterModel, setShowRegisterModel] = useState(false);
  const [editingModelId, setEditingModelId] = useState<number | null>(null);
  const [rmName, setRmName] = useState("");
  const [rmVendor, setRmVendor] = useState("");
  const [rmSeries, setRmSeries] = useState("");
  const [rmBaseUrl, setRmBaseUrl] = useState("https://api.chinarouter.net/v1");
  const [rmApiKey, setRmApiKey] = useState("");
  const [rmApiKeyHint, setRmApiKeyHint] = useState("");
  const [rmModelName, setRmModelName] = useState("");
  const [rmInputPrice, setRmInputPrice] = useState("");
  const [rmOutputPrice, setRmOutputPrice] = useState("");
  const [rmSubmitting, setRmSubmitting] = useState(false);
  const [rmError, setRmError] = useState("");
  const isEditingModel = editingModelId != null;

  const resetModelForm = useCallback(() => {
    setRmError("");
    setRmName("");
    setRmVendor("");
    setRmSeries("");
    setRmBaseUrl("https://api.chinarouter.net/v1");
    setRmApiKey("");
    setRmApiKeyHint("");
    setRmModelName("");
    setRmInputPrice("");
    setRmOutputPrice("");
    setEditingModelId(null);
  }, []);

  const openRegisterModel = useCallback(() => {
    resetModelForm();
    setShowRegisterModel(true);
  }, [resetModelForm]);

  const openEditModel = useCallback((m: ModelItem) => {
    setRmError("");
    setEditingModelId(m.id);
    setRmName(m.name || "");
    setRmVendor(m.vendor || "");
    setRmSeries(m.series || "");
    setRmBaseUrl(m.baseUrl || "https://api.chinarouter.net/v1");
    setRmApiKey("");
    setRmApiKeyHint(m.apiKeyMasked || "");
    setRmModelName(m.modelName || m.name || "");
    setRmInputPrice(m.inputPricePer1m != null ? String(m.inputPricePer1m) : "");
    setRmOutputPrice(m.outputPricePer1m != null ? String(m.outputPricePer1m) : "");
    setShowRegisterModel(true);
  }, []);

  const closeModelForm = useCallback(() => {
    setShowRegisterModel(false);
    resetModelForm();
  }, [resetModelForm]);

  const submitRegisterModel = useCallback(async () => {
    setRmError("");
    if (!rmName.trim() || !rmVendor.trim() || !rmSeries.trim()) {
      setRmError(tx("home.needModelFields"));
      return;
    }
    if (!rmBaseUrl.trim() || !rmModelName.trim()) {
      setRmError(tx("home.needEndpointFields"));
      return;
    }
    if (!isEditingModel && !rmApiKey.trim()) {
      setRmError(tx("home.needEndpointFields"));
      return;
    }
    if (!rmInputPrice.trim() || !rmOutputPrice.trim()) {
      setRmError(tx("home.needPriceFields"));
      return;
    }
    const inputPrice = parseFloat(rmInputPrice);
    const outputPrice = parseFloat(rmOutputPrice);
    if (isNaN(inputPrice) || inputPrice < 0 || isNaN(outputPrice) || outputPrice < 0) {
      setRmError(tx("home.priceNonNeg"));
      return;
    }
    setRmSubmitting(true);
    try {
      const payloadBase = {
        name: rmName.trim(),
        vendor: rmVendor.trim(),
        series: rmSeries.trim(),
        baseUrl: rmBaseUrl.trim().replace(/\/+$/, ""),
        modelName: rmModelName.trim(),
        inputPricePer1m: inputPrice,
        outputPricePer1m: outputPrice,
        accessType: "api",
        backend: "api",
      };
      if (isEditingModel && editingModelId != null) {
        const r = await evalGraphqlApi.updateModel({
          modelId: editingModelId,
          ...payloadBase,
          apiKey: rmApiKey.trim() || null,
        });
        if (!r.updateModel.success) {
          setRmError(r.updateModel.message || tx("home.updateFailed"));
          return;
        }
        closeModelForm();
        setModelsNotice(tx("home.modelUpdated"));
        setTimeout(() => setModelsNotice(""), 4000);
        void loadModels();
        void loadGraph();
      } else {
        const r = await evalGraphqlApi.registerModel({
          ...payloadBase,
          apiKey: rmApiKey.trim(),
        });
        if (!r.registerModel.success) {
          setRmError(r.registerModel.message || tx("home.registerFailed"));
          return;
        }
        closeModelForm();
        setModelsNotice(tx("home.modelRegistered"));
        setTimeout(() => setModelsNotice(""), 4000);
        void loadModels();
      }
    } catch (e: any) {
      setRmError(e.message || (isEditingModel ? tx("home.updateFailed") : tx("home.registerFailed")));
    } finally {
      setRmSubmitting(false);
    }
  }, [
    rmName,
    rmVendor,
    rmSeries,
    rmBaseUrl,
    rmApiKey,
    rmModelName,
    rmInputPrice,
    rmOutputPrice,
    isEditingModel,
    editingModelId,
    closeModelForm,
    loadModels,
    loadGraph,
  ]);

  const [datasets, setDatasets] = useState<DatasetItem[]>([]);
  const [datasetsLoading, setDatasetsLoading] = useState(false);
  const [datasetsError, setDatasetsError] = useState("");
  const [datasetsPage, setDatasetsPage] = useState(1);
  const [datasetsTotal, setDatasetsTotal] = useState(0);

  const loadDatasets = useCallback(async (page = datasetsPage) => {
    setDatasetsLoading(true);
    setDatasetsError("");
    try {
      const r = await evalGraphqlApi.listDatasets({ page, pageSize: PAGE_SIZE });
      setDatasets(r.datasets.items);
      setDatasetsTotal(r.datasets.total);
      setDatasetsPage(r.datasets.page);
    } catch (e: any) {
      setDatasetsError(e.message || tx("common.loadingFailed"));
    } finally {
      setDatasetsLoading(false);
    }
  }, [datasetsPage]);

  useEffect(() => {
    if (activeTab === "datasets") {
      void loadDatasets(datasetsPage);
    }
  }, [activeTab, datasetsPage, loadDatasets]);


  const filterPanel = (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <div className="workspace-panel-header" style={{ flexShrink: 0, marginBottom: 16 }}>
        <div className="workspace-panel-title">{tx("home.panelFilters")}</div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          className="workspace-nested-tile"
          style={{ background: nestBg, padding: "14px 14px 12px" }}
        >
          <FieldLabel color={fg3}>{tx("home.vendor")}</FieldLabel>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
            {graphData.vendors.length === 0 && (
              <span style={{ fontFamily: SF_TEXT, fontSize: 12, color: fg4 }}>{tx("home.loading")}</span>
            )}
            {[...graphData.vendors].sort().map((v) => (
              <label
                key={v}
                className="flex items-center gap-2 cursor-pointer"
                style={{ fontFamily: SF_TEXT, fontSize: 13, color: fg2, minHeight: 28, letterSpacing: "-0.16px" }}
              >
                <input
                  type="checkbox"
                  checked={filterVendors.includes(v)}
                  onChange={(e) => {
                    if (e.target.checked) setFilterVendors((prev) => [...prev, v]);
                    else setFilterVendors((prev) => prev.filter((x) => x !== v));
                  }}
                  style={{ accentColor: fg, width: 14, height: 14, cursor: "pointer" }}
                />
                {v}
              </label>
            ))}
          </div>
        </div>

        <div
          className="workspace-nested-tile"
          style={{ background: nestBg, padding: 14, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div>
            <FieldLabel color={fg3}>{tx("home.accessType")}</FieldLabel>
            <select
              value={filterAccessType}
              onChange={(e) => setFilterAccessType(e.target.value)}
              className={inputClassName}
              style={{ ...inputBaseStyle(fg, inputBg, inputBorder), appearance: "none" }}
            >
              <option value="">{tx("home.all")}</option>
              {ACCESS_TYPES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel color={fg3}>{tx("home.inferenceBackend")}</FieldLabel>
            <select
              value={filterBackend}
              onChange={(e) => setFilterBackend(e.target.value)}
              className={inputClassName}
              style={{ ...inputBaseStyle(fg, inputBg, inputBorder), appearance: "none" }}
            >
              <option value="">{tx("home.all")}</option>
              {BACKENDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel color={fg3}>{tx("home.minScore")}</FieldLabel>
            <input
              type="number"
              value={filterMinScore}
              onChange={(e) => setFilterMinScore(e.target.value)}
              placeholder="如 60"
              min={0}
              max={100}
              className={inputClassName}
              style={inputBaseStyle(fg, inputBg, inputBorder)}
            />
          </div>

          <div>
            <FieldLabel color={fg3}>{tx("home.maxCostUsd")}</FieldLabel>
            <input
              type="number"
              value={filterMaxCost}
              onChange={(e) => setFilterMaxCost(e.target.value)}
              placeholder="如 10"
              min={0}
              step="any"
              className={inputClassName}
              style={inputBaseStyle(fg, inputBg, inputBorder)}
            />
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          paddingTop: 16,
          marginTop: 16,
          borderTop: `1px solid ${divider}`,
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={applyFilter}
          disabled={graphLoading}
          className="workspace-pill workspace-focusable transition-opacity duration-200 hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            flex: 1,
            fontFamily: SF_TEXT,
            fontSize: TYPE.body.fontSize,
            fontWeight: 600,
            letterSpacing: TYPE.body.letterSpacing,
            color: accentFg,
            background: accent,
            border: "none",
            borderRadius: 980,
            padding: "8px 12px",
            minHeight: 36,
            cursor: graphLoading ? "not-allowed" : "pointer",
          }}
        >
          {tx("home.applyFilter")}
        </button>
        <button
          type="button"
          onClick={resetFilter}
          disabled={graphLoading}
          className="workspace-pill workspace-focusable transition-opacity duration-200 hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            flex: 1,
            fontFamily: SF_TEXT,
            fontSize: TYPE.body.fontSize,
            fontWeight: 500,
            letterSpacing: TYPE.body.letterSpacing,
            color: fg,
            background: "transparent",
            border: `1px solid ${accent}`,
            borderRadius: 980,
            padding: "8px 12px",
            minHeight: 36,
            cursor: graphLoading ? "not-allowed" : "pointer",
          }}
        >
          {tx("home.resetFilter")}
        </button>
      </div>
    </div>
  );


  const detailPanel = (
    <div className="workspace-panel-stack">
      <div
        className="workspace-panel-header"
        style={{
          marginBottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div className="workspace-panel-title">{tx("home.panelDetail")}</div>
        {selectedPoint && (
          <button
            type="button"
            className={`workspace-focusable ${toggleButtonClass(isDark)}`}
            style={{ background: "transparent", border: "none", cursor: "pointer", color: fg2, flexShrink: 0 }}
            aria-label={tx("a11y.closeDetail")}
            title={tx("common.close")}
            onClick={() => setSelectedPoint(null)}
          >
            <svg className={TOGGLE_ICON_BOX} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      {!selectedPoint ? (
        <EmptyState
          style={{ paddingTop: 40, paddingBottom: 40 }}
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 5v2M12 17v2M5 12h2M17 12h2" />
            </svg>
          }
        >
          {tx("home.clickBubbleHint")}
        </EmptyState>
      ) : (
        <>
          <div>
            <div
              style={{
                fontFamily: SF_DISPLAY,
                fontSize: TYPE.displaySm.fontSize,
                fontWeight: 600,
                color: fg,
                letterSpacing: TYPE.displaySm.letterSpacing,
                lineHeight: TYPE.displaySm.lineHeight,
                marginBottom: "8px",
              }}
            >
              {selectedPoint.name}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge bg={badgeBg} color={fg2}>
                {selectedPoint.vendor}
              </Badge>
              <Badge bg={badgeBg} color={fg2}>
                {selectedPoint.series}
              </Badge>
            </div>
          </div>

          <div>
            <div
              style={{
                fontFamily: SF_DISPLAY,
                fontSize: "40px",
                fontWeight: 600,
                color: fg,
                letterSpacing: "-0.28px",
                lineHeight: 1.1,
              }}
            >
              {selectedPoint.compositeScore.toFixed(1)}
            </div>
            <div style={{ fontFamily: SF_TEXT, fontSize: TYPE.label.fontSize, color: fg3, marginTop: "4px", letterSpacing: TYPE.label.letterSpacing }}>{tx("home.compositeScore")}</div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
            {[
              { label: tx("home.costPerTask"), value: formatCost(selectedPoint.costPerTask) },
              { label: tx("home.colInputPrice"), value: formatPrice(selectedPoint.inputPricePer1m, tx("home.pendingPrice")) },
              { label: tx("home.colOutputPrice"), value: formatPrice(selectedPoint.outputPricePer1m, tx("home.pendingPrice")) },
              { label: tx("home.latencyP50"), value: selectedPoint.latencyP50 == null ? "—" : `${selectedPoint.latencyP50.toFixed(0)}ms` },
              { label: tx("home.throughput"), value: selectedPoint.throughput == null ? "—" : `${selectedPoint.throughput.toFixed(1)} tok/s` },
            ].map((s) => (
              <div
                key={s.label}
                className="workspace-nested-tile"
                style={{
                  background: nestBg,
                  padding: "10px 10px",
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontFamily: SF_MONO,
                    fontSize: 12,
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "-0.12px",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={s.value}
                >
                  {s.value}
                </div>
                <div
                  style={{
                    fontFamily: SF_TEXT,
                    fontSize: TYPE.micro.fontSize,
                    color: fg3,
                    marginTop: 4,
                    letterSpacing: TYPE.micro.letterSpacing,
                    lineHeight: TYPE.micro.lineHeight,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={s.label}
                >
                  {s.label}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <FieldLabel color={fg3}>{tx("home.capabilityRadar")}</FieldLabel>
            <CapabilityRadar
              domainScores={selectedPoint.domainScores}
              fg={fg}
              fg3={fg3}
              accent={accent}
              t={tx}
              size={200}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <FieldLabel color={fg3}>{tx("home.domainScores")}</FieldLabel>
            {selectedPoint.domainScores.map((ds) => (
              <DomainScoreBar
                key={ds.domain}
                ds={ds}
                fg={fg}
                fg2={fg2}
                fg3={fg3}
                divider={divider}
                label={tx(domainI18nKey(ds.domain)) === tx("home.domain.unknown") ? ds.domain : tx(domainI18nKey(ds.domain))}
              />
            ))}
          </div>

          <PillButton
            primary
            fg={fg}
            fg3={fg3}
            accent={accent}
            accentFg={accentFg}
            divider={divider}
            onClick={() => addToCompare(selectedPoint)}
            disabled={compareList.some((x) => x.modelId === selectedPoint.modelId)}
          >
            {compareList.some((x) => x.modelId === selectedPoint.modelId) ? tx("home.alreadyCompared") : tx("home.joinCompare")}
          </PillButton>
        </>
      )}

      {compareList.length > 0 && (
        <div style={{ borderTop: `1px solid ${divider}`, paddingTop: "16px" }}>
          <FieldLabel color={fg3}>{tx("home.compareList", { n: compareList.length })}</FieldLabel>
          <div className="flex flex-wrap gap-1.5" style={{ marginBottom: "12px" }}>
            {compareList.map((p) => (
              <span
                key={p.modelId}
                className="inline-flex items-center gap-1.5"
                style={{
                  fontFamily: SF_TEXT,
                  fontSize: "12px",
                  color: fg,
                  background: badgeBg,
                  borderRadius: "980px",
                  padding: "4px 6px 4px 12px",
                  letterSpacing: "-0.1px",
                }}
              >
                {p.name}
                <button
                  onClick={() => removeFromCompare(p.modelId)}
                  aria-label={tx("home.removeNamed", { name: p.name })}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: fg3,
                    cursor: "pointer",
                    fontSize: "14px",
                    lineHeight: 1,
                    padding: "2px 6px",
                    borderRadius: "50%",
                    minWidth: "20px",
                    minHeight: "20px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <PillButton
            primary
            fg={fg}
            fg3={fg3}
            accent={accent}
            accentFg={accentFg}
            divider={divider}
            onClick={() => setShowCompare(true)}
            disabled={compareList.length < 2}
          >
            {tx("home.viewCompare")}
          </PillButton>
          {compareList.length < 2 && (
            <div style={{ fontFamily: SF_TEXT, fontSize: "12px", color: fg4, marginTop: "8px", letterSpacing: "-0.1px" }}>
              {tx("home.compareNeedTwoHint")}
            </div>
          )}
        </div>
      )}
    </div>
  );


  const canvasPanel = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        minHeight: 0,
        gap: 16,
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
          minHeight: isNarrow ? "min(400px, 58dvh)" : 360,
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
              <svg width="16" height="8" style={{ display: "inline-block" }}>
                <line x1="0" y1="4" x2="16" y2="4" stroke={pareto} strokeOpacity={PARETO_STROKE_OPACITY} strokeWidth="1.5" strokeDasharray="4 3" />
              </svg>
              {tx("home.paretoFront")}
            </span>
          )}
        </div>
      )}
      <div ref={observeCanvas} className="score-graph-stage__canvas">
      {plotted.length === 0 && !graphLoading ? (
        <EmptyState
          style={{ position: "absolute", inset: 0 }}
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="6" cy="16" r="2.2" />
              <circle cx="12" cy="8" r="2.2" />
              <circle cx="18" cy="12" r="2.2" />
              <path d="M8 15l3.2-5.5M14 9.5l3.2 2" />
            </svg>
          }
        >
          {graphData.points.length ? tx("board.noAxis", { axis: tx("home.costPerTask") }) : tx("home.emptyEvalData")}
        </EmptyState>
      ) : (
        <svg
          width={geom.W}
          height={geom.H}
          style={{ display: "block" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPoint(null);
          }}
        >
          {/* 空白画布点击取消选中（点位命中区会 stopPropagation） */}
          <rect
            x={0}
            y={0}
            width={geom.W}
            height={geom.H}
            fill="transparent"
            style={{ cursor: selectedPoint ? "default" : undefined }}
            onClick={() => setSelectedPoint(null)}
          />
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
              style={{ pointerEvents: "none" }}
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
              style={{ pointerEvents: "none" }}
            />
          ))}

          <line x1={geom.ML} x2={geom.W - geom.MR} y1={geom.H - geom.MB} y2={geom.H - geom.MB} stroke={fg} strokeOpacity={isDark ? 0.28 : 0.22} strokeWidth={1} style={{ pointerEvents: "none" }} />
          <line x1={geom.ML} x2={geom.ML} y1={geom.MT} y2={geom.H - geom.MB} stroke={fg} strokeOpacity={isDark ? 0.28 : 0.22} strokeWidth={1} style={{ pointerEvents: "none" }} />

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
                y={geom.H - geom.MB + 18}
                textAnchor="middle"
                style={{ fontFamily: SF_MONO, fontSize: "10px", fill: fg3, pointerEvents: "none" }}
              >
                {label}
              </text>
            );
          })}
          {geom.yTicks.map((v) => (
            <text
              key={`ty-${v}`}
              x={geom.ML - 8}
              y={geom.toY(v) + 3}
              textAnchor="end"
              style={{ fontFamily: SF_MONO, fontSize: "10px", fill: fg3, pointerEvents: "none" }}
            >
              {v}
            </text>
          ))}

          <text
            x={geom.ML + geom.plotW / 2}
            y={geom.H - 8}
            textAnchor="middle"
            style={{ fontFamily: SF_TEXT, fontSize: "11px", fill: fg3, letterSpacing: "-0.08px", pointerEvents: "none" }}
          >
            {tx("home.axisCostLog")}
          </text>
          <text
            x={14}
            y={geom.MT + geom.plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90, 14, ${geom.MT + geom.plotH / 2})`}
            style={{ fontFamily: SF_TEXT, fontSize: "11px", fill: fg3, letterSpacing: "0.02em", pointerEvents: "none" }}
          >{tx("home.compositeScore")}</text>

          {geom.seriesLines.map((line, i) => (
            <polyline
              key={`series-${i}`}
              points={line.pts.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke={vendorColor(line.vendor, graphData.vendors)}
              strokeOpacity={SERIES_STROKE_OPACITY}
              strokeWidth={1.2}
              style={{ pointerEvents: "none" }}
            />
          ))}

          {geom.frontierPts.length >= 2 && (() => {
            const pts = geom.frontierPts;
            const bottom = geom.H - geom.MB;
            const right = geom.W - geom.MR;
            let stair = `M ${pts[0].x},${pts[0].y}`;
            for (let i = 1; i < pts.length; i++) stair += ` H ${pts[i].x} V ${pts[i].y}`;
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
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8, delay: 0.3, ease }}
                  style={{ pointerEvents: "none" }}
                />
                {pts.map((p, i) => (
                  <circle
                    key={`fp-${i}`}
                    cx={p.x}
                    cy={p.y}
                    r={3}
                    fill={pareto}
                    fillOpacity={0.9}
                    style={{ pointerEvents: "none" }}
                  />
                ))}
                <text
                  x={Math.min(last.x + 4, right)}
                  y={last.y - 10}
                  textAnchor="end"
                  style={{ fontFamily: SF_TEXT, fontSize: "10px", fill: pareto, letterSpacing: "0.02em", fontWeight: 600, pointerEvents: "none" }}
                >
                  {tx("home.paretoBest")}
                </text>
                <text
                  x={right - 6}
                  y={bottom - 8}
                  textAnchor="end"
                  style={{ fontFamily: SF_TEXT, fontSize: "10px", fill: pareto, opacity: 0.45, letterSpacing: "0.02em", pointerEvents: "none" }}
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
              <text
                x={geom.ML - 8}
                y={hoverPoint.cy + 3}
                textAnchor="end"
                style={{ fontFamily: SF_MONO, fontSize: "10px", fill: fg, fontWeight: 600 }}
              >
                {hoverPoint.point.compositeScore.toFixed(1)}
              </text>
              <text
                x={hoverPoint.cx}
                y={geom.H - geom.MB + 18}
                textAnchor="middle"
                style={{ fontFamily: SF_MONO, fontSize: "10px", fill: fg, fontWeight: 600 }}
              >
                {formatCost(hoverPoint.point.costPerTask)}
              </text>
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
            left: Math.min(hoverPoint.cx + 14, geom.W - 180),
            top: Math.max(hoverPoint.cy - 10, 8),
            background: isDark ? "rgba(28,28,30,0.92)" : "rgba(255,255,255,0.92)",
            borderRadius: "12px",
            boxShadow: shadow,
            padding: "12px 14px",
            pointerEvents: "none",
            zIndex: 10,
            minWidth: "168px",
          }}
        >
          <div style={{ fontFamily: SF_DISPLAY, fontSize: "14px", fontWeight: 600, color: fg, letterSpacing: "-0.22px", marginBottom: "2px", lineHeight: 1.25 }}>
            {hoverPoint.point.name}
          </div>
          <div style={{ fontFamily: SF_TEXT, fontSize: "12px", color: fg3, marginBottom: "8px", letterSpacing: "-0.12px" }}>
            {hoverPoint.point.vendor}
          </div>
          {hoverPoint.point.onFrontier && (
            <div style={{ fontFamily: SF_TEXT, fontSize: "11px", color: pareto, fontWeight: 600, letterSpacing: "-0.08px", marginBottom: "8px" }}>
              {tx("home.paretoLegend")}
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "auto auto", gap: "4px 14px", fontFamily: SF_MONO, fontSize: "11px", color: fg2 }}>
            <span style={{ color: fg3 }}>{tx("home.scoreShort")}</span>
            <span style={{ fontWeight: 600, color: fg }}>{hoverPoint.point.compositeScore.toFixed(1)}</span>
            <span style={{ color: fg3 }}>{tx("home.costShort")}</span>
            <span>{formatCost(hoverPoint.point.costPerTask)}</span>
            <span style={{ color: fg3 }}>{tx("home.colInputPrice")}</span>
            <span>{formatPrice(hoverPoint.point.inputPricePer1m, tx("home.pendingPrice"))}</span>
            <span style={{ color: fg3 }}>{tx("home.colOutputPrice")}</span>
            <span>{formatPrice(hoverPoint.point.outputPricePer1m, tx("home.pendingPrice"))}</span>
            <span style={{ color: fg3 }}>P50</span>
            <span>{hoverPoint.point.latencyP50 == null ? "—" : `${hoverPoint.point.latencyP50.toFixed(0)}ms`}</span>
            <span style={{ color: fg3 }}>{tx("home.throughput")}</span>
            <span>{hoverPoint.point.throughput == null ? "—" : `${hoverPoint.point.throughput.toFixed(1)} tok/s`}</span>
            <span style={{ color: fg3 }}>{tx("home.valueForMoney")}</span>
            <span>#{hoverPoint.point.valueRank}</span>
          </div>
        </motion.div>
      )}

      </div>
      </div>
    </div>
  );


  const statusBadge = (status: string) => {
    if (status === "Running") {
      return (
        <Badge bg={accent} color={accentFg}>
          <span className="inline-flex items-center gap-1.5">
            <span className="pulse-dot" aria-hidden />
            Running
          </span>
        </Badge>
      );
    }
    if (status === "Done") {
      return (
        <Badge bg={badgeBg} color={fg}>
          Done
        </Badge>
      );
    }
    if (status === "Failed") {
      return (
        <Badge bg={errorBg} color={ERROR_COLOR}>
          Failed
        </Badge>
      );
    }
    if (status === "Paused") {
      return (
        <Badge bg={badgeBg} color={fg2}>
          Paused
        </Badge>
      );
    }
    if (status === "Pending") {
      return (
        <Badge bg={badgeBg} color={fg3}>
          Pending
        </Badge>
      );
    }
    return (
      <Badge bg={badgeBg} color={fg3}>
        {status}
      </Badge>
    );
  };

  const tasksPanel = (
    <div className="workspace-panel-stack">
      <div className="workspace-panel-header" style={{ marginBottom: 0 }}>
        <div className="workspace-panel-title">{tx("home.tabTasks")}</div>
        <div className="workspace-panel-caption">{tx("home.tasksCaption")}</div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={taskStatusFilter}
            onChange={(e) => {
              setTaskStatusFilter(e.target.value);
              setTasksPage(1);
            }}
            className={inputClassName}
            style={{
              ...inputBaseStyle(fg, inputBg, inputBorder),
              width: "auto",
              minWidth: 130,
              appearance: "none",
              borderRadius: 11,
              minHeight: 36,
            }}
            aria-label={tx("a11y.statusFilter")}
          >
            <option value="">{tx("home.allStatuses")}</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {actionMessage && (
            <span style={{ fontFamily: SF_TEXT, fontSize: 14, color: fg2, letterSpacing: "-0.22px" }}>{actionMessage}</span>
          )}
        </div>
        <PillButton primary fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void openCreateTask()}>
          {tx("home.newEvalTask")}
        </PillButton>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["taskUid", tx("home.tasksSortById")],
            ["name", tx("home.tasksSortByName")],
            ["model", tx("home.tasksSortByModel")],
          ] as const
        ).map(([key, label]) => {
          const active = taskSort.key === key;
          const dirLabel = taskSort.dir === "asc" ? tx("home.tasksSortAsc") : tx("home.tasksSortDesc");
          return (
            <button
              key={key}
              type="button"
              className="workspace-pill workspace-focusable"
              onClick={() => toggleTaskSort(key)}
              aria-pressed={active}
              aria-label={`${label}${active ? ` · ${dirLabel}` : ""}`}
              style={{
                fontFamily: SF_TEXT,
                fontSize: 12,
                fontWeight: active ? 600 : 400,
                letterSpacing: "-0.12px",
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
              {active ? (taskSort.dir === "asc" ? " ↑" : " ↓") : ""}
            </button>
          );
        })}
      </div>

      {tasksError && (
        <div style={{ fontFamily: SF_TEXT, fontSize: 14, color: error }}>{tasksError}</div>
      )}

      {tasks.length === 0 && !tasksLoading ? (
        <EmptyState
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6h11M9 12h11M9 18h11" />
              <path d="M4.5 6.5l1 1 2-2M4.5 12.5l1 1 2-2M4.5 18.5l1 1 2-2" />
            </svg>
          }
        >
          {tx("home.noTasks")}
        </EmptyState>
      ) : (
        <div
          className="tasks-list-frame workspace-nested-tile"
          style={
            {
              background: nestBg,
              padding: "0 14px",
              ["--tasks-list-bg" as string]: nestBg,
            } as React.CSSProperties
          }
        >
          <table className="workspace-table" style={{ minWidth: 720 }}>
            <thead>
              <tr>
                {(
                  [
                    { key: "taskUid" as const, label: tx("home.tableTaskId"), sortable: true },
                    { key: "name" as const, label: tx("home.tableName"), sortable: true },
                    { key: "model" as const, label: tx("home.model"), sortable: true },
                    { key: null, label: tx("home.tableBackend"), sortable: false },
                    { key: null, label: tx("home.status"), sortable: false },
                    { key: null, label: tx("home.tableProgress"), sortable: false },
                    { key: null, label: tx("home.tableActions"), sortable: false },
                  ] as const
                ).map((col) => (
                  <th key={col.label}>
                    {col.sortable && col.key ? (
                      <button
                        type="button"
                        className="workspace-focusable"
                        onClick={() => toggleTaskSort(col.key)}
                        style={{
                          font: "inherit",
                          color: taskSort.key === col.key ? fg : "inherit",
                          background: "transparent",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {col.label}
                        {taskSort.key === col.key ? (
                          <span aria-hidden style={{ fontSize: 10, opacity: 0.8 }}>
                            {taskSort.dir === "asc" ? "↑" : "↓"}
                          </span>
                        ) : null}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tasks.map((tk) => (
                <tr key={tk.taskUid} data-row>
                  <td style={{ fontFamily: SF_MONO, fontSize: 11, color: fg3, whiteSpace: "nowrap" }}>
                    {tk.taskUid}
                  </td>
                  <td
                    style={{
                      color: fg,
                      fontWeight: 500,
                      letterSpacing: "-0.1px",
                      maxWidth: 180,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={tk.name}
                  >
                    {tk.name}
                  </td>
                  <td style={{ color: fg2, letterSpacing: "-0.1px", whiteSpace: "nowrap" }}>
                    {tk.modelName}
                    <span style={{ color: fg4, marginLeft: 6, fontSize: 11 }}>{tk.modelVendor}</span>
                  </td>
                  <td style={{ color: fg2, fontFamily: SF_MONO, fontSize: 12, whiteSpace: "nowrap" }}>
                    {tk.backend}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {statusBadge(tk.status)}
                    {tk.status === "Failed" && (tk.errorType || tk.error) && (
                      <div
                        title={tk.error || ""}
                        style={{
                          color: error,
                          fontSize: 11,
                          marginTop: 4,
                          maxWidth: 140,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {tk.errorType || "UNKNOWN"}
                      </div>
                    )}
                  </td>
                  <td style={{ minWidth: 100 }}>
                    {tk.status === "Running" || tk.status === "Paused" ? (
                      <div className="flex items-center gap-2">
                        <div style={{ flex: 1, height: 3, borderRadius: 2, background: divider, overflow: "hidden" }}>
                          <div
                            style={{
                              height: "100%",
                              width: `${Math.max(0, Math.min(100, tk.progress))}%`,
                              background: fg,
                              borderRadius: 2,
                              transition: "width 0.4s cubic-bezier(0.25,0.4,0.25,1)",
                            }}
                          />
                        </div>
                        <span style={{ fontFamily: SF_MONO, fontSize: 11, color: fg2 }}>{tk.progress.toFixed(0)}%</span>
                      </div>
                    ) : (
                      <span style={{ color: fg4, fontSize: 12 }}>—</span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {tk.status === "Running" && (
                        <PillButton small fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void taskAction(tk.taskUid, "pause")}>
                          {tx("home.pause")}
                        </PillButton>
                      )}
                      {tk.status === "Paused" && (
                        <PillButton small fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void taskAction(tk.taskUid, "resume")}>
                          {tx("home.resume")}
                        </PillButton>
                      )}
                      {tk.status === "Failed" && (
                        <PillButton small fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void taskAction(tk.taskUid, "resume")}>
                          {tx("home.rerun")}
                        </PillButton>
                      )}
                      {tk.status === "Done" && (
                        <PillButton small fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void openReport(tk.taskUid)}>
                          {tx("home.report")}
                        </PillButton>
                      )}
                      <PillButton
                        small
                        fg={fg}
                        fg3={fg3}
                        accent={accent}
                        accentFg={accentFg}
                        divider={divider}
                        onClick={() => {
                          if (window.confirm(tx("home.deleteTaskConfirm", { name: tk.name }))) {
                            void taskAction(tk.taskUid, "delete");
                          }
                        }}
                      >
                        {tx("home.delete")}
                      </PillButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tasksLoading && tasks.length === 0 && (
        <div style={{ display: "flex", justifyContent: "center", padding: 28 }}>
          <LoadingDots color="bg-current" />
        </div>
      )}

      <PaginationBar
        page={tasksPage}
        pageSize={PAGE_SIZE}
        total={tasksTotal}
        onChange={setTasksPage}
        fg={fg}
        fg3={fg3}
        accent={accent}
        accentFg={accentFg}
        divider={divider}
        prevLabel={tx("home.pagePrev")}
        nextLabel={tx("home.pageNext")}
        summary={tx("home.pageSummary", { total: tasksTotal, page: tasksPage, size: PAGE_SIZE })}
      />
    </div>
  );


  const modelsPanel = (
    <div className="workspace-panel-stack">
      <div className="workspace-panel-header" style={{ marginBottom: 0 }}>
        <div className="workspace-panel-title">{tx("home.tabModels")}</div>
        <div className="workspace-panel-caption">{tx("home.modelsCaption")}</div>
      </div>
      <div className="flex items-center justify-between flex-wrap gap-3">
        {modelsNotice ? (
          <span style={{ fontFamily: SF_TEXT, fontSize: 14, color: fg2, letterSpacing: "-0.22px" }}>{modelsNotice}</span>
        ) : (
          <span className="workspace-panel-caption" style={{ marginTop: 0 }}>
            {tx("home.modelFilterResult", { n: modelsTotal })}
          </span>
        )}
        <PillButton primary fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={openRegisterModel}>
          {tx("home.registerModel")}
        </PillButton>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          applyModelsFilter();
        }}
        className="workspace-nested-tile"
        style={{
          display: "grid",
          gridTemplateColumns: isNarrow ? "1fr" : "1.2fr 1fr 1fr 1.2fr auto",
          gap: SPACE[3],
          alignItems: "end",
          background: nestBg,
          padding: 16,
        }}
      >
        <div>
          <FieldLabel color={fg3}>{tx("home.modelFilterName")}</FieldLabel>
          <input
            value={mfName}
            onChange={(e) => setMfName(e.target.value)}
            placeholder={tx("home.modelFilterNamePlaceholder")}
            className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
          />
        </div>
        <div>
          <FieldLabel color={fg3}>{tx("home.modelFilterVendor")}</FieldLabel>
          <input
            value={mfVendor}
            onChange={(e) => setMfVendor(e.target.value)}
            placeholder={tx("home.modelFilterVendorPlaceholder")}
            className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
          />
        </div>
        <div>
          <FieldLabel color={fg3}>{tx("home.modelFilterSeries")}</FieldLabel>
          <input
            value={mfSeries}
            onChange={(e) => setMfSeries(e.target.value)}
            placeholder={tx("home.modelFilterSeriesPlaceholder")}
            className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
          />
        </div>
        <div>
          <FieldLabel color={fg3}>{tx("home.modelFilterModelName")}</FieldLabel>
          <input
            value={mfModelName}
            onChange={(e) => setMfModelName(e.target.value)}
            placeholder={tx("home.modelFilterModelNamePlaceholder")}
            className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap" style={{ paddingBottom: "1px" }}>
          <PillButton
            type="submit"
            primary
            fg={fg}
            fg3={fg3}
            accent={accent}
            accentFg={accentFg}
            divider={divider}
          >
            {tx("home.modelFilterApply")}
          </PillButton>
          <PillButton
            fg={fg}
            fg3={fg3}
            accent={accent}
            accentFg={accentFg}
            divider={divider}
            onClick={resetModelsFilter}
            disabled={
              !modelsFilterActive && !mfName && !mfVendor && !mfSeries && !mfModelName
            }
          >
            {tx("home.modelFilterReset")}
          </PillButton>
        </div>
      </form>

      {modelsError && (
        <div style={{ fontFamily: SF_TEXT, fontSize: 14, color: error }}>{modelsError}</div>
      )}
      {models.length === 0 && !modelsLoading ? (
        <EmptyState
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <path d="M8 10h8M8 14h5" />
            </svg>
          }
        >
          {modelsFilterActive ? tx("home.noModelsMatched") : tx("home.noModels")}
        </EmptyState>
      ) : (
        <div
          className="tasks-list-frame workspace-nested-tile"
          style={
            {
              background: nestBg,
              padding: "0 14px",
              ["--tasks-list-bg" as string]: nestBg,
            } as React.CSSProperties
          }
        >
          <table className="workspace-table" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                {[tx("home.tableName"), tx("home.tableVendor"), tx("home.tableSeries"), tx("home.colAccess"), tx("home.colModelName"), tx("home.colInputPrice"), tx("home.colOutputPrice"), tx("home.colActions")].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {models.map((m) => (
                <tr key={m.id} data-row>
                  <td style={{ color: fg, fontWeight: 500, letterSpacing: "-0.1px", whiteSpace: "nowrap" }}>
                    {m.name}
                  </td>
                  <td style={{ color: fg2, whiteSpace: "nowrap" }}>{m.vendor}</td>
                  <td style={{ color: fg2, whiteSpace: "nowrap" }}>{m.series}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <AccessBadge access={m.accessType || "api"} tokens={t} t={tx} />
                  </td>
                  <td style={{ color: fg2, fontFamily: SF_MONO, fontSize: 12, whiteSpace: "nowrap" }}>
                    {m.modelName || "—"}
                  </td>
                  <td
                    style={{
                      color: m.inputPricePer1m == null ? error : fg2,
                      fontFamily: SF_MONO,
                      fontSize: 12,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatPrice(m.inputPricePer1m, tx("home.pendingPrice"))}
                  </td>
                  <td
                    style={{
                      color: m.outputPricePer1m == null ? error : fg2,
                      fontFamily: SF_MONO,
                      fontSize: 12,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatPrice(m.outputPricePer1m, tx("home.pendingPrice"))}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <PillButton
                        small
                        fg={fg}
                        fg3={fg3}
                        accent={accent}
                        accentFg={accentFg}
                        divider={divider}
                        onClick={() => openEditModel(m)}
                      >
                        {tx("home.edit")}
                      </PillButton>
                      <PillButton
                        small
                        fg={fg}
                        fg3={fg3}
                        accent={accent}
                        accentFg={accentFg}
                        divider={divider}
                        onClick={() => {
                          if (
                            window.confirm(
                              tx("home.deleteModelConfirm", {
                                name: m.name,
                              }),
                            )
                          ) {
                            void deleteModel(m.id);
                          }
                        }}
                      >
                        {tx("home.delete")}
                      </PillButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modelsLoading && models.length === 0 && (
        <div style={{ display: "flex", justifyContent: "center", padding: 28 }}>
          <LoadingDots color="bg-current" />
        </div>
      )}
      <PaginationBar
        page={modelsPage}
        pageSize={PAGE_SIZE}
        total={modelsTotal}
        onChange={(p) => {
          setModelsPage(p);
          void loadModels(undefined, p);
        }}
        fg={fg}
        fg3={fg3}
        accent={accent}
        accentFg={accentFg}
        divider={divider}
        prevLabel={tx("home.pagePrev")}
        nextLabel={tx("home.pageNext")}
        summary={tx("home.pageSummary", { total: modelsTotal, page: modelsPage, size: PAGE_SIZE })}
      />
    </div>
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
        d.snapshot.toLowerCase().includes(q)
      );
    });
    list.sort((a, b) => {
      if (datasetSort === "samples") return b.sampleCount - a.sampleCount;
      if (datasetSort === "domain") {
        const byDom = a.domain.localeCompare(b.domain);
        return byDom !== 0 ? byDom : a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [datasets, datasetQuery, datasetTagSel, datasetSort]);

  const lbVendors = useMemo(
    () => [...new Set(graphData.points.map((p) => p.vendor).filter(Boolean))].sort(),
    [graphData.points],
  );

  const leaderboardTagSidebar = (
    <TagFilterSidebar
      tokens={t}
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

  const datasetsTagSidebar = (
    <TagFilterSidebar
      tokens={t}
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
            fontSize: 13,
            fontWeight: 500,
            color: fg,
            background: "transparent",
            border: `1px solid ${accent}`,
            borderRadius: 980,
            padding: "7px 16px",
            minHeight: 34,
            cursor: "pointer",
            width: "100%",
          }}
        >
          {tx("home.dsTag.reset")}
        </button>
      }
    />
  );

  const datasetsPanel = (
    <div>
      <div className="workspace-panel-header">
        <div className="workspace-panel-title">{tx("home.tabDatasets")}</div>
        <div className="workspace-panel-caption">{tx("home.datasetsCaption")}</div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: SPACE[3],
          alignItems: "center",
          marginBottom: SECTION_GAP,
        }}
      >
        <input
          className={inputClassName}
          type="search"
          value={datasetQuery}
          onChange={(e) => setDatasetQuery(e.target.value)}
          placeholder={tx("home.datasetsSearchPlaceholder")}
          style={{ ...inputBaseStyle(fg, inputBg, inputBorder), maxWidth: 360, flex: "1 1 220px" }}
        />
        <span className="workspace-panel-caption" style={{ marginTop: 0 }}>
          {tx("home.datasetsResultCount", { n: filteredDatasets.length })}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: SECTION_GAP }}>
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
                minHeight: 30,
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {datasetsError && (
        <div style={{ fontFamily: SF_TEXT, fontSize: "14px", color: error, marginBottom: "12px" }}>{datasetsError}</div>
      )}
      {filteredDatasets.length === 0 && !datasetsLoading ? (
        <EmptyState
          icon={
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="12" cy="6" rx="7" ry="2.5" />
              <path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6" />
              <path d="M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
            </svg>
          }
        >
          {tx("home.noDatasets")}
        </EmptyState>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isNarrow
              ? "1fr"
              : "repeat(auto-fill, minmax(min(100%, 320px), 1fr))",
            gap: GRID_GAP,
            alignItems: "stretch",
          }}
        >
          {filteredDatasets.map((d, idx) => (
            <motion.div
              key={d.id}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: Math.min(idx * 0.04, 0.24), ease }}
              style={{ height: "100%", display: "flex" }}
            >
              <DatasetCard
                dataset={d}
                tokens={t}
                t={tx}
                onClick={() => {
                  setDatasetDetail(d);
                  void (async () => {
                    try {
                      const r = await evalGraphqlApi.recordDatasetView(d.id);
                      const next = r.recordDatasetView;
                      if (!next?.success) return;
                      const viewCount = next.viewCount ?? (d.viewCount ?? 0) + 1;
                      setDatasets((prev) =>
                        prev.map((item) =>
                          item.id === d.id ? { ...item, viewCount } : item,
                        ),
                      );
                      setDatasetDetail((prev) =>
                        prev && prev.id === d.id ? { ...prev, viewCount } : prev,
                      );
                    } catch {
                      /* ignore view counter errors */
                    }
                  })();
                }}
              />
            </motion.div>
          ))}
        </div>
      )}
      {datasetsLoading && datasets.length === 0 && (
        <div style={{ display: "flex", justifyContent: "center", padding: "24px" }}>
          <LoadingDots color="bg-current" />
        </div>
      )}
      <PaginationBar
        page={datasetsPage}
        pageSize={PAGE_SIZE}
        total={datasetsTotal}
        onChange={setDatasetsPage}
        fg={fg}
        fg3={fg3}
        accent={accent}
        accentFg={accentFg}
        divider={divider}
        prevLabel={tx("home.pagePrev")}
        nextLabel={tx("home.pageNext")}
        summary={tx("home.pageSummary", { total: datasetsTotal, page: datasetsPage, size: PAGE_SIZE })}
      />
    </div>
  );


  const modelVendorGroups = useMemo(() => {
    const map = new Map<string, ModelItem[]>();
    for (const m of ctModels) {
      if (!map.has(m.vendor)) map.set(m.vendor, []);
      map.get(m.vendor)!.push(m);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [ctModels]);


    return (
    <div className="workspace-shell" style={{ background: bg }}>
      <nav
        className="nav-glass flex items-center justify-between shrink-0 z-50 sticky top-0"
        style={{
          height: "var(--workspace-nav-h)",
          minHeight: "var(--workspace-nav-h)",
          padding: "0 clamp(12px, 2vw, 24px)",
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
        }}
      >
        <div className="flex items-center gap-4" style={{ minWidth: 0 }}>
          <div className="flex items-center gap-2.5 shrink-0">
            {isNarrow && (
              <button
                type="button"
                className={`workspace-focusable ${toggleButtonClass(isDark)}`}
                style={{ background: "transparent", border: "none", cursor: "pointer", color: fg2 }}
                aria-label={tx("a11y.openMenu")}
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen(true)}
              >
                <svg className={TOGGLE_ICON_BOX} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
            )}
            <img src="/openprobe.png" alt="logo" style={{ width: 22, height: 22 }} />
            <span style={{ fontFamily: SF_DISPLAY, fontSize: "17px", fontWeight: 600, color: fg, letterSpacing: "-0.374px", whiteSpace: "nowrap" }}>{tx("home.brand")}</span>
          </div>

          {!isNarrow && (
            <div className="flex items-center gap-1" style={{ marginLeft: "10px" }}>
              {tabs.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    data-active={active}
                    className="workspace-focusable transition-colors duration-200"
                    style={{
                      position: "relative",
                      fontFamily: SF_TEXT,
                      fontSize: TYPE.body.fontSize,
                      fontWeight: active ? 600 : 400,
                      letterSpacing: TYPE.body.letterSpacing,
                      color: active ? fg : fg2,
                      background: "transparent",
                      border: "none",
                      borderRadius: "980px",
                      padding: "5px 12px",
                      cursor: "pointer",
                      minHeight: "36px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-tab-pill"
                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                        style={{
                          position: "absolute",
                          inset: "3px 0",
                          background: badgeBg,
                          borderRadius: "980px",
                        }}
                      />
                    )}
                    <span className="relative inline-flex items-center gap-1.5">
                      {TAB_ICONS[tab.key]}
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {userEmail && !isNarrow && (
            <span
              style={{
                fontFamily: SF_TEXT,
                fontSize: "12px",
                color: fg3,
                letterSpacing: "-0.12px",
                maxWidth: "160px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {userEmail}
            </span>
          )}
          <div className="flex items-center gap-0.5">
            <LocaleToggle />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className={`workspace-focusable ${toggleButtonClass(isDark)}`}
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: fg2,
              }}
              aria-label={tx("home.logout")}
              title={tx("home.logout")}
            >
              <svg className={TOGGLE_ICON_BOX} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
            </button>
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            className="nav-mobile-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease }}
            role="dialog"
            aria-modal="true"
            aria-label={tx("a11y.openMenu")}
          >
            <div className="nav-mobile-overlay__header">
              <div className="flex items-center gap-2.5">
                <img src="/openprobe.png" alt="" style={{ width: 22, height: 22 }} />
                <span style={{ fontFamily: SF_DISPLAY, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.374px" }}>{tx("home.brand")}</span>
              </div>
              <button
                type="button"
                className={`workspace-focusable ${toggleButtonClass(isDark)}`}
                style={{ background: "transparent", border: "none", cursor: "pointer", color: fg2 }}
                aria-label={tx("a11y.closeMenu")}
                onClick={() => setMobileNavOpen(false)}
              >
                <svg className={TOGGLE_ICON_BOX} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            {userEmail && (
              <div style={{ fontFamily: SF_TEXT, fontSize: "13px", color: fg3, letterSpacing: "-0.16px", marginTop: "8px" }}>
                {userEmail}
              </div>
            )}
            <div className="nav-mobile-overlay__tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className="nav-mobile-overlay__tab workspace-focusable"
                  data-active={activeTab === tab.key}
                  onClick={() => {
                    setActiveTab(tab.key);
                    setMobileNavOpen(false);
                  }}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {TAB_ICONS[tab.key]}
                    {tab.label}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="workspace-main overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.995 }}
            transition={{ duration: 0.35, ease }}
            style={{ height: "100%", minHeight: 0, minWidth: 0, width: "100%", maxWidth: "100%" }}
          >
            {activeTab === "leaderboard" && (
              <div
                className={isNarrow ? "h-full workspace-page--scroll" : "h-full min-h-0 overflow-hidden"}
                style={{ position: "relative" }}
              >
                <div className={`workspace-page${isNarrow ? "" : " workspace-page--fill"}`}>
                  {isNarrow && (
                    <div style={{ marginBottom: SPACE[3], flexShrink: 0 }}>
                      <PillButton
                        small
                        fg={fg}
                        fg3={fg3}
                        accent={accent}
                        accentFg={accentFg}
                        divider={divider}
                        onClick={() => setShowTagSidebar((v) => !v)}
                      >
                        {showTagSidebar ? tx("home.collapseFilter") : tx("home.expandFilter")}
                      </PillButton>
                    </div>
                  )}
                  <div
                    className={isNarrow ? "workspace-split workspace-split--stack" : "workspace-split"}
                  >
                    {(!isNarrow || showTagSidebar) && (
                      <div
                        style={{
                          width: isNarrow ? "100%" : tagSidebarWidth,
                          flexShrink: 0,
                          minWidth: 0,
                          height: isNarrow ? undefined : "100%",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <Card
                          bg={panelBg}
                          shadow="var(--op-board-shadow)"
                          noPadding
                          style={{ height: isNarrow ? undefined : "100%", minHeight: 0, flex: 1 }}
                        >
                          <div
                            style={{
                              padding: PANEL_PAD,
                              height: isNarrow ? undefined : "100%",
                              boxSizing: "border-box",
                              display: "flex",
                              flexDirection: "column",
                            }}
                          >
                            {leaderboardTagSidebar}
                          </div>
                        </Card>
                      </div>
                    )}

                    {!isNarrow && (
                      <ColResizeHandle
                        divider={divider}
                        accent={accent}
                        label={tx("home.resizeFilter")}
                        onMouseDown={beginTagSidebarResize}
                      />
                    )}

                    <div
                      className="workspace-split__pane workspace-split__pane--grow"
                      style={{
                        width: isNarrow ? "100%" : undefined,
                        height: isNarrow ? undefined : "100%",
                      }}
                    >
                      <Card
                        bg={panelBg}
                        shadow="var(--op-board-shadow)"
                        noPadding
                        style={{
                          height: isNarrow ? undefined : "100%",
                          minHeight: 0,
                          flex: 1,
                          display: "flex",
                          flexDirection: "column",
                          minWidth: 0,
                          maxWidth: "100%",
                        }}
                      >
                        <div
                          style={{
                            padding: isNarrow ? 12 : PANEL_PAD,
                            height: isNarrow ? undefined : "100%",
                            boxSizing: "border-box",
                            overflow: "auto",
                            minHeight: 0,
                            minWidth: 0,
                            maxWidth: "100%",
                          }}
                        >
                          <LeaderboardOverview
                            dimension={lbDimension}
                            onDimension={setLbDimension}
                            loadFailed={!!graphError}
                            onOpenCompare={() => setShowCompare(true)}
                            points={graphData.points}
                            tokens={t}
                            t={tx}
                            loading={graphLoading}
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
                            compareIds={compareList.map((p) => p.modelId)}
                            onToggleCompare={toggleCompare}
                          />
                          {graphError && (
                            <div
                              style={{
                                fontFamily: SF_TEXT,
                                fontSize: 13,
                                color: error,
                                marginTop: 12,
                              }}
                            >
                              {graphError}
                            </div>
                          )}
                        </div>
                      </Card>
                    </div>
                  </div>
                </div>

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
                          width: "min(400px, 92%)",
                          background: panelBg,
                          boxShadow: shadow,
                          zIndex: 31,
                          overflowY: "auto",
                          padding: PANEL_PAD,
                          borderRadius: "12px 0 0 12px",
                        }}
                      >
                        {detailPanel}
                      </motion.aside>
                    </>
                  )}
                </AnimatePresence>
              </div>
            )}

            {activeTab === "graph" && (
              <div className={isNarrow ? "h-full workspace-page--scroll" : "h-full min-h-0 overflow-hidden"}>
                <div className={`workspace-page${isNarrow ? "" : " workspace-page--fill"}`}>
                  {isNarrow && (
                    <div style={{ marginBottom: SPACE[3], flexShrink: 0 }}>
                      <PillButton small fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => setShowFilterPanel((v) => !v)}>
                        {showFilterPanel ? tx("home.collapseFilter") : tx("home.expandFilter")}
                      </PillButton>
                    </div>
                  )}
                  <div className={isNarrow ? "workspace-split workspace-split--stack" : "workspace-split"}>
                    {(!isNarrow || showFilterPanel) && (
                      <div
                        style={{
                          width: isNarrow ? "100%" : graphLeftWidth,
                          flexShrink: 0,
                          minWidth: 0,
                          height: isNarrow ? undefined : "100%",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <Card bg={panelBg} shadow={shadow} noPadding style={{ height: isNarrow ? undefined : "100%", minHeight: 0, flex: 1 }}>
                          <div style={{ padding: PANEL_PAD, height: isNarrow ? undefined : "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>{filterPanel}</div>
                        </Card>
                      </div>
                    )}

                    {!isNarrow && (
                      <ColResizeHandle
                        divider={divider}
                        accent={accent}
                        label={tx("home.resizeFilter")}
                        onMouseDown={beginGraphResize("left")}
                      />
                    )}

                    <div
                      className="workspace-split__pane workspace-split__pane--grow"
                      style={{
                        width: isNarrow ? "100%" : undefined,
                        height: isNarrow ? undefined : "100%",
                      }}
                    >
                      <Card
                        bg={panelBg}
                        shadow={shadow}
                        noPadding
                        style={{
                          height: isNarrow ? undefined : "100%",
                          minHeight: isNarrow ? "min(440px, 70dvh)" : 0,
                          flex: 1,
                          minWidth: 0,
                          maxWidth: "100%",
                        }}
                      >
                        <div
                          style={{
                            padding: PANEL_PAD,
                            height: isNarrow ? undefined : "100%",
                            boxSizing: "border-box",
                            minHeight: isNarrow ? "min(440px, 70dvh)" : 0,
                            minWidth: 0,
                            position: "relative",
                            display: "flex",
                            flexDirection: "column",
                          }}
                        >
                          {graphLoading && graphData.points.length === 0 ? (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, minHeight: "min(400px, 60dvh)" }}>
                              <LoadingDots color="bg-current" />
                            </div>
                          ) : (
                            canvasPanel
                          )}
                          {graphError && (
                            <div
                              style={{
                                position: "absolute",
                                top: 16,
                                right: 16,
                                fontFamily: SF_TEXT,
                                fontSize: 12,
                                color: error,
                                background: isDark ? "rgba(28,28,30,0.92)" : "rgba(255,255,255,0.92)",
                                borderRadius: 8,
                                padding: "6px 10px",
                                boxShadow: shadow,
                                zIndex: 5,
                              }}
                            >
                              {graphError}
                            </div>
                          )}
                        </div>
                      </Card>
                    </div>

                    {!isNarrow && (
                      <ColResizeHandle
                        divider={divider}
                        accent={accent}
                        label={tx("home.resizeDetail")}
                        onMouseDown={beginGraphResize("right")}
                      />
                    )}

                    <div
                      style={{
                        width: isNarrow ? "100%" : graphRightWidth,
                        flexShrink: 0,
                        minWidth: 0,
                        height: isNarrow ? undefined : "100%",
                        display: "flex",
                        flexDirection: "column",
                      }}
                    >
                      <Card bg={panelBg} shadow={shadow} noPadding style={{ height: isNarrow ? undefined : "100%", minHeight: 0, flex: 1 }}>
                        <div style={{ padding: PANEL_PAD, height: isNarrow ? undefined : "100%", boxSizing: "border-box", overflowY: "auto" }}>{detailPanel}</div>
                      </Card>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "tasks" && (
              <div className={isNarrow ? "h-full workspace-page--scroll" : "h-full min-h-0 overflow-hidden"}>
                <div className={`workspace-page${isNarrow ? "" : " workspace-page--fill"}`}>
                  <Card
                    bg={panelBg}
                    shadow={shadow}
                    noPadding
                    style={{
                      height: isNarrow ? undefined : "100%",
                      minHeight: 0,
                      minWidth: 0,
                      maxWidth: "100%",
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                    }}
                  >
                    <div
                      style={{
                        padding: PANEL_PAD,
                        height: isNarrow ? undefined : "100%",
                        boxSizing: "border-box",
                        overflow: "auto",
                        minHeight: 0,
                        minWidth: 0,
                      }}
                    >
                      {tasksPanel}
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === "models" && (
              <div className={isNarrow ? "h-full workspace-page--scroll" : "h-full min-h-0 overflow-hidden"}>
                <div className={`workspace-page${isNarrow ? "" : " workspace-page--fill"}`}>
                  <Card
                    bg={panelBg}
                    shadow={shadow}
                    noPadding
                    style={{
                      height: isNarrow ? undefined : "100%",
                      minHeight: 0,
                      minWidth: 0,
                      maxWidth: "100%",
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                    }}
                  >
                    <div
                      style={{
                        padding: PANEL_PAD,
                        height: isNarrow ? undefined : "100%",
                        boxSizing: "border-box",
                        overflow: "auto",
                        minHeight: 0,
                        minWidth: 0,
                      }}
                    >
                      {modelsPanel}
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === "datasets" && (
              <div className={isNarrow ? "h-full workspace-page--scroll" : "h-full min-h-0 overflow-hidden"}>
                <div className={`workspace-page${isNarrow ? "" : " workspace-page--fill"}`}>
                  {isNarrow && (
                    <div style={{ marginBottom: SPACE[3], flexShrink: 0 }}>
                      <PillButton
                        small
                        fg={fg}
                        fg3={fg3}
                        accent={accent}
                        accentFg={accentFg}
                        divider={divider}
                        onClick={() => setShowTagSidebar((v) => !v)}
                      >
                        {showTagSidebar ? tx("home.collapseFilter") : tx("home.expandFilter")}
                      </PillButton>
                    </div>
                  )}
                  <div className={isNarrow ? "workspace-split workspace-split--stack" : "workspace-split"}>
                    {(!isNarrow || showTagSidebar) && (
                      <div
                        style={{
                          width: isNarrow ? "100%" : tagSidebarWidth,
                          flexShrink: 0,
                          minWidth: 0,
                          height: isNarrow ? undefined : "100%",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <Card
                          bg={panelBg}
                          shadow={shadow}
                          noPadding
                          style={{ height: isNarrow ? undefined : "100%", minHeight: 0, flex: 1 }}
                        >
                          <div
                            style={{
                              padding: PANEL_PAD,
                              height: isNarrow ? undefined : "100%",
                              boxSizing: "border-box",
                              display: "flex",
                              flexDirection: "column",
                            }}
                          >
                            {datasetsTagSidebar}
                          </div>
                        </Card>
                      </div>
                    )}

                    {!isNarrow && (
                      <ColResizeHandle
                        divider={divider}
                        accent={accent}
                        label={tx("home.resizeFilter")}
                        onMouseDown={beginTagSidebarResize}
                      />
                    )}

                    <div
                      className="workspace-split__pane workspace-split__pane--grow"
                      style={{
                        width: isNarrow ? "100%" : undefined,
                        height: isNarrow ? undefined : "100%",
                      }}
                    >
                      <Card
                        bg={panelBg}
                        shadow={shadow}
                        noPadding
                        style={{
                          height: isNarrow ? undefined : "100%",
                          minHeight: 0,
                          flex: 1,
                          display: "flex",
                          flexDirection: "column",
                          minWidth: 0,
                          maxWidth: "100%",
                        }}
                      >
                        <div
                          style={{
                            padding: PANEL_PAD,
                            height: isNarrow ? undefined : "100%",
                            boxSizing: "border-box",
                            overflow: "auto",
                            minHeight: 0,
                            minWidth: 0,
                            maxWidth: "100%",
                          }}
                        >
                          {datasetsPanel}
                        </div>
                      </Card>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Modal state={{ isOpen: showLogoutConfirm, setOpen: setShowLogoutConfirm, open: () => setShowLogoutConfirm(true), close: () => setShowLogoutConfirm(false), toggle: () => setShowLogoutConfirm((prev) => !prev) }}>
        <Modal.Backdrop variant="blur">
          <Modal.Container placement="center" size="sm" className="flex items-center justify-center">
            <Modal.Dialog
              style={{
                background: card,
                borderRadius: "12px",
                boxShadow: shadow,
                padding: "16px 20px 18px",
              }}
            >
              <Modal.Header>
                <Modal.Heading
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "21px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "0.23px",
                    lineHeight: 1.19,
                  }}
                >{tx("home.logoutConfirmTitle")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <p style={{ fontFamily: SF_TEXT, fontSize: "14px", color: fg2, letterSpacing: "-0.15px", margin: 0 }}>{tx("home.logoutConfirmBody")}</p>
              </Modal.Body>
              <Modal.Footer style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "16px", paddingTop: "14px", borderTop: `1px solid ${divider}` }}>
                <PillButton fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => setShowLogoutConfirm(false)}>{tx("home.cancel")}</PillButton>
                <PillButton primary fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void handleLogout()}>{tx("home.logout")}</PillButton>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <Modal state={{ isOpen: showCreateTask, setOpen: setShowCreateTask, open: () => setShowCreateTask(true), close: () => setShowCreateTask(false), toggle: () => setShowCreateTask((prev) => !prev) }}>
        <Modal.Backdrop variant="blur">
          <Modal.Container placement="center" size="md" scroll="inside" className="flex items-center justify-center">
            <Modal.Dialog
              style={{
                background: card,
                borderRadius: "12px",
                boxShadow: shadow,
                padding: "16px 20px 18px",
              }}
            >
              <Modal.Header style={{ marginBottom: "16px" }}>
                <Modal.Heading
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "21px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "0.23px",
                    lineHeight: 1.19,
                  }}
                >{tx("home.newEvalTask")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body style={{ padding: 0 }}>
                {ctLoadingData ? (
                  <div style={{ display: "flex", justifyContent: "center", padding: "32px" }}>
                    <LoadingDots color="bg-current" />
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div>
                      <FieldLabel color={fg3}>{tx("home.taskName")}</FieldLabel>
                      <input
                        type="text"
                        value={ctName}
                        onChange={(e) => setCtName(e.target.value)}
                        placeholder={tx("home.taskNamePlaceholder")}
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>

                    <div>
                      <FieldLabel color={fg3}>{tx("home.model")}</FieldLabel>
                      <select
                        value={ctModelId === "" ? "" : String(ctModelId)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCtModelId(v === "" ? "" : Number(v));
                        }}
                        className={inputClassName}
            style={{ ...inputBaseStyle(fg, inputBg, inputBorder), appearance: "none" }}
                      >
                        {modelVendorGroups.map(([vendor, ms]) => (
                          <optgroup key={vendor} label={vendor}>
                            {ms.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.vendor} / {m.name}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>

                    <div>
                      <FieldLabel color={fg3}>{tx("home.datasetsMulti")}</FieldLabel>
                      <div
                        style={{
                          maxHeight: "160px",
                          overflowY: "auto",
                          border: `1px solid ${inputBorder}`,
                          borderRadius: "10px",
                          padding: "8px 12px",
                          background: inputBg,
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                        }}
                      >
                        {ctDatasets.length === 0 && (
                          <span style={{ fontFamily: SF_TEXT, fontSize: "12px", color: fg4 }}>{tx("home.noDatasets")}</span>
                        )}
                        {ctDatasets.length > 0 && (
                          <label
                            className="flex items-center gap-2 cursor-pointer"
                            style={{
                              fontFamily: SF_TEXT,
                              fontSize: "13px",
                              fontWeight: 600,
                              color: fg,
                              minHeight: "28px",
                              borderBottom: `1px solid ${divider}`,
                              paddingBottom: "6px",
                              marginBottom: "2px",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={
                                ctDatasets.length > 0 &&
                                ctDatasets.every((d) => ctDatasetIds.includes(d.id))
                              }
                              ref={(el) => {
                                if (!el) return;
                                const all = ctDatasets.every((d) => ctDatasetIds.includes(d.id));
                                const some = ctDatasets.some((d) => ctDatasetIds.includes(d.id));
                                el.indeterminate = some && !all;
                              }}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setCtDatasetIds(ctDatasets.map((d) => d.id));
                                } else {
                                  setCtDatasetIds([]);
                                }
                              }}
                              style={{ accentColor: fg, width: "14px", height: "14px", cursor: "pointer" }}
                            />
                            <span>{tx("home.selectAllDatasets")}</span>
                            <span style={{ color: fg4, fontSize: "11px", fontWeight: 400 }}>
                              {ctDatasetIds.length}/{ctDatasets.length}
                            </span>
                          </label>
                        )}
                        {ctDatasets.map((d) => (
                          <label
                            key={d.id}
                            className="flex items-center gap-2 cursor-pointer"
                            style={{ fontFamily: SF_TEXT, fontSize: "13px", color: fg2, minHeight: "28px" }}
                          >
                            <input
                              type="checkbox"
                              checked={ctDatasetIds.includes(d.id)}
                              onChange={(e) => {
                                if (e.target.checked) setCtDatasetIds((prev) => [...prev, d.id]);
                                else setCtDatasetIds((prev) => prev.filter((x) => x !== d.id));
                              }}
                              style={{ accentColor: fg, width: "14px", height: "14px", cursor: "pointer" }}
                            />
                            <span>
                              {d.name}
                              <span style={{ color: fg4, fontSize: "11px", marginLeft: "6px" }}>
                                {d.domain} · {d.snapshot}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div>
                        <FieldLabel color={fg3}>{tx("home.inferenceBackend")}</FieldLabel>
                        <select
                          value={ctBackend}
                          onChange={(e) => setCtBackend(e.target.value)}
                          className={inputClassName}
            style={{ ...inputBaseStyle(fg, inputBg, inputBorder), appearance: "none" }}
                        >
                          {BACKENDS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <FieldLabel color={fg3}>temperature</FieldLabel>
                        <input
                          type="number"
                          value={ctTemperature}
                          onChange={(e) => setCtTemperature(e.target.value)}
                          min={0}
                          max={2}
                          step={0.1}
                          className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                        />
                      </div>
                    </div>

                    <div>
                      <FieldLabel color={fg3}>maxTokens</FieldLabel>
                      <input
                        type="number"
                        value={ctMaxTokens}
                        onChange={(e) => setCtMaxTokens(e.target.value)}
                        min={1}
                        step={1}
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>

                    {ctError && (
                      <div
                        style={{
                          background: errorBg,
                          border: `1px solid ${errorBorder}`,
                          color: error,
                          fontFamily: SF_TEXT,
                          fontSize: "13px",
                          borderRadius: "10px",
                          padding: "10px 14px",
                        }}
                      >
                        {ctError}
                      </div>
                    )}
                  </div>
                )}
              </Modal.Body>
              <Modal.Footer style={{ marginTop: "16px", paddingTop: "14px", borderTop: `1px solid ${divider}`, display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <PillButton fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => setShowCreateTask(false)}>{tx("home.cancel")}</PillButton>
                <PillButton primary fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void submitCreateTask()} disabled={ctSubmitting || ctLoadingData}>
                  {ctSubmitting ? tx("home.creating") : tx("home.createTask")}
                </PillButton>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <Modal state={{ isOpen: reportTaskUid !== null, setOpen: (open: boolean) => { if (!open) setReportTaskUid(null); }, open: () => {}, close: () => setReportTaskUid(null), toggle: () => setReportTaskUid((prev) => (prev ? null : prev)) }}>
        <Modal.Backdrop variant="blur">
          <Modal.Container placement="center" size="lg" scroll="inside" className="flex items-center justify-center">
            <Modal.Dialog
              className="!max-w-[min(1280px,96vw)] w-[min(1280px,96vw)]"
              style={{
                background: card,
                borderRadius: "14px",
                boxShadow: shadow,
                padding: "22px 28px 20px",
                width: "min(1280px, 96vw)",
                maxWidth: "min(1280px, 96vw)",
                overflowX: "hidden",
                boxSizing: "border-box",
              }}
            >
              <Modal.Header style={{ marginBottom: "18px" }}>
                <Modal.Heading
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "24px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "-0.3px",
                    lineHeight: 1.2,
                  }}
                >{tx("home.evalReport")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body style={{ padding: 0, overflowX: "hidden", minWidth: 0, maxWidth: "100%" }}>
                {reportLoading ? (
                  <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
                    <LoadingDots color="bg-current" />
                  </div>
                ) : reportError ? (
                  <div style={{ fontFamily: SF_TEXT, fontSize: "13px", color: error }}>{reportError}</div>
                ) : report ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "20px", minWidth: 0, maxWidth: "100%", overflowX: "hidden" }}>
                    <div>
                      <div style={{ fontFamily: SF_TEXT, fontSize: "14px", color: fg3, letterSpacing: "-0.1px", marginBottom: "6px" }}>
                        {report.taskName} · {report.modelName}
                      </div>
                      <div
                        style={{
                          fontFamily: SF_DISPLAY,
                          fontSize: "44px",
                          fontWeight: 600,
                          color: fg,
                          letterSpacing: "-1.2px",
                          lineHeight: 1,
                        }}
                      >
                        {report.compositeScore.toFixed(1)}
                      </div>
                      <div style={{ fontFamily: SF_TEXT, fontSize: "13px", color: fg3, marginTop: "6px" }}>{tx("home.compositeScore")}</div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                      {[
                        { label: tx("home.costPerTask"), value: formatCost(report.costPerTask) },
                        { label: tx("home.latencyP50"), value: report.latencyP50 == null ? "—" : `${report.latencyP50.toFixed(0)}ms` },
                        { label: tx("home.throughput"), value: report.throughput == null ? "—" : `${report.throughput.toFixed(1)} tok/s` },
                      ].map((s) => (
                        <div
                          key={s.label}
                          className="workspace-nested-tile"
                          style={{
                            background: nestBg,
                            padding: "14px 16px",
                          }}
                        >
                          <div style={{ fontFamily: SF_MONO, fontSize: "16px", fontWeight: 600, color: fg, letterSpacing: "-0.2px" }}>
                            {s.value}
                          </div>
                          <div style={{ fontFamily: SF_TEXT, fontSize: "12px", color: fg3, marginTop: "4px" }}>{s.label}</div>
                        </div>
                      ))}
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: isNarrow
                          ? "1fr"
                          : "minmax(240px, 320px) minmax(0, 1fr)",
                        gap: isNarrow ? "18px" : "28px",
                        alignItems: "start",
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <FieldLabel color={fg3}>{tx("home.capabilityRadar")}</FieldLabel>
                        <CapabilityRadar
                          domainScores={report.domainScores}
                          fg={fg}
                          fg3={fg3}
                          accent={accent}
                          t={tx}
                          size={240}
                        />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
                        <FieldLabel color={fg3}>{tx("home.domainScores")}</FieldLabel>
                        {report.domainScores.map((ds) => (
                          <DomainScoreBar
                            key={ds.domain}
                            ds={ds}
                            fg={fg}
                            fg2={fg2}
                            fg3={fg3}
                            divider={divider}
                            label={tx(domainI18nKey(ds.domain)) === tx("home.domain.unknown") ? ds.domain : tx(domainI18nKey(ds.domain))}
                          />
                        ))}
                      </div>
                    </div>

                    {report.sampleResults?.length > 0 && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <FieldLabel color={fg3}>{tx("home.financeSamples")}</FieldLabel>
                        <SampleResultsScrollTable
                          samples={report.sampleResults}
                          divider={divider}
                          inputBg={inputBg}
                          fg={fg}
                          fg2={fg2}
                          fg3={fg3}
                          error={error}
                        />
                      </div>
                    )}

                    {report.fingerprint && (
                      <div>
                        <FieldLabel color={fg3}>{tx("home.fingerprint")}</FieldLabel>
                        <pre
                          style={{
                            fontFamily: SF_MONO,
                            fontSize: "12px",
                            color: fg2,
                            background: inputBg,
                            border: `1px solid ${divider}`,
                            borderRadius: "10px",
                            padding: "14px 16px",
                            overflowX: "hidden",
                            margin: 0,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            overflowWrap: "anywhere",
                            maxWidth: "100%",
                            lineHeight: 1.55,
                          }}
                        >
                          {(() => {
                            try {
                              return JSON.stringify(JSON.parse(report.fingerprint), null, 2);
                            } catch {
                              return report.fingerprint;
                            }
                          })()}
                        </pre>
                      </div>
                    )}
                  </div>
                ) : null}
              </Modal.Body>
              <Modal.Footer style={{ marginTop: "20px", paddingTop: "16px", borderTop: `1px solid ${divider}`, display: "flex", justifyContent: "flex-end" }}>
                <PillButton fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => setReportTaskUid(null)}>{tx("common.close")}</PillButton>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <Modal state={{ isOpen: showCompare, setOpen: setShowCompare, open: () => setShowCompare(true), close: () => setShowCompare(false), toggle: () => setShowCompare((prev) => !prev) }}>
        <Modal.Backdrop variant="blur">
          <Modal.Container placement="center" size="lg" scroll="inside" className="flex items-center justify-center">
            <Modal.Dialog
              style={{
                background: card,
                borderRadius: "12px",
                boxShadow: shadow,
                padding: "16px 20px 18px",
              }}
            >
              <Modal.Header style={{ marginBottom: "16px" }}>
                <Modal.Heading
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "21px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "0.23px",
                    lineHeight: 1.19,
                  }}
                >
                  {tx("home.compareTitle", { n: compareList.length })}
                </Modal.Heading>
              </Modal.Header>
              <Modal.Body style={{ padding: 0 }}>
                <div className="flex flex-wrap gap-1.5" style={{ marginBottom: "16px" }}>
                  {compareList.map((p) => (
                    <span
                      key={p.modelId}
                      className="inline-flex items-center gap-1.5"
                      style={{
                        fontFamily: SF_TEXT,
                        fontSize: "12px",
                        color: fg,
                        background: badgeBg,
                        borderRadius: "980px",
                        padding: "4px 6px 4px 12px",
                        letterSpacing: "-0.1px",
                      }}
                    >
                      {p.name}
                      <button
                        onClick={() => removeFromCompare(p.modelId)}
                        aria-label={tx("home.removeNamed", { name: p.name })}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: fg3,
                          cursor: "pointer",
                          fontSize: "14px",
                          lineHeight: 1,
                          padding: "2px 6px",
                          borderRadius: "50%",
                          minWidth: "20px",
                          minHeight: "20px",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                {compareNotice && (
                  <div style={{ fontFamily: SF_TEXT, fontSize: "12px", color: error, marginBottom: "12px" }}>{compareNotice}</div>
                )}

                {compareList.length >= 2 && (
                  <div style={{ marginBottom: 16 }}>
                    <FieldLabel color={fg3}>{tx("home.capabilityRadar")}</FieldLabel>
                    <div
                      className="flex flex-wrap"
                      style={{ gap: 12, justifyContent: "center", marginTop: 8 }}
                    >
                      {compareList.map((p) => (
                        <div key={`radar-${p.modelId}`} style={{ textAlign: "center", minWidth: 160 }}>
                          <CapabilityRadar
                            domainScores={p.domainScores}
                            fg={fg}
                            fg3={fg3}
                            accent={accent}
                            t={tx}
                            size={168}
                          />
                          <div
                            style={{
                              fontFamily: SF_TEXT,
                              fontSize: 12,
                              fontWeight: 600,
                              color: fg,
                              marginTop: 4,
                              letterSpacing: "-0.12px",
                            }}
                          >
                            {p.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {compareList.length >= 2 ? (
                  <div
                    style={{
                      background: inputBg,
                      border: `1px solid ${divider}`,
                      borderRadius: "12px",
                      padding: "0",
                    }}
                  >
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ borderCollapse: "collapse", width: "100%", fontFamily: SF_TEXT, fontSize: "14px" }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: "left", color: fg3, fontWeight: 600, padding: "8px 12px 8px 0", borderBottom: `1px solid ${divider}`, fontSize: "12px", letterSpacing: "0.02em", whiteSpace: "nowrap" }}>{tx("home.metric")}</th>
                          {compareList.map((p) => (
                            <th
                              key={p.modelId}
                              style={{ textAlign: "right", color: fg, fontWeight: 600, padding: "8px 0 8px 12px", borderBottom: `1px solid ${divider}`, letterSpacing: "-0.2px", maxWidth: "140px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                            >
                              {p.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {compareDomains.map((domain) => (
                          <tr key={domain} data-row>
                            <td style={{ color: fg2, padding: "8px 12px 8px 0", borderBottom: `1px solid ${divider}`, letterSpacing: "-0.1px", whiteSpace: "nowrap" }}>
                              {domain}
                            </td>
                            {compareList.map((p) => {
                              const d = p.domainScores.find((x) => x.domain === domain);
                              return (
                                <td key={p.modelId} style={{ textAlign: "right", color: fg, fontFamily: SF_MONO, fontSize: "12px", padding: "8px 0 8px 12px", borderBottom: `1px solid ${divider}` }}>
                                  {d ? d.score.toFixed(1) : "—"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        <tr data-row>
                          <td style={{ color: fg, fontWeight: 600, padding: "8px 12px 8px 0", borderBottom: `1px solid ${divider}`, letterSpacing: "-0.1px" }}>{tx("home.compositeScore")}</td>
                          {compareList.map((p) => (
                            <td key={p.modelId} style={{ textAlign: "right", color: fg, fontWeight: 600, fontFamily: SF_MONO, fontSize: "12px", padding: "8px 0 8px 12px", borderBottom: `1px solid ${divider}` }}>
                              {p.compositeScore.toFixed(1)}
                            </td>
                          ))}
                        </tr>
                        <tr data-row>
                          <td style={{ color: fg2, padding: "8px 12px 0 0", letterSpacing: "-0.1px" }}>{tx("home.costPerTask")}</td>
                          {compareList.map((p) => (
                            <td key={p.modelId} style={{ textAlign: "right", color: fg, fontFamily: SF_MONO, fontSize: "12px", padding: "8px 0 0 12px" }}>
                              {formatCost(p.costPerTask)}
                            </td>
                          ))}
                        </tr>
                        <tr data-row>
                          <td style={{ color: fg2, padding: "8px 12px 0 0", letterSpacing: "-0.1px" }}>{tx("home.colInputPrice")}</td>
                          {compareList.map((p) => (
                            <td key={p.modelId} style={{ textAlign: "right", color: fg, fontFamily: SF_MONO, fontSize: "12px", padding: "8px 0 0 12px" }}>
                              {formatPrice(p.inputPricePer1m, tx("home.pendingPrice"))}
                            </td>
                          ))}
                        </tr>
                        <tr data-row>
                          <td style={{ color: fg2, padding: "8px 12px 0 0", letterSpacing: "-0.1px" }}>{tx("home.colOutputPrice")}</td>
                          {compareList.map((p) => (
                            <td key={p.modelId} style={{ textAlign: "right", color: fg, fontFamily: SF_MONO, fontSize: "12px", padding: "8px 0 0 12px" }}>
                              {formatPrice(p.outputPricePer1m, tx("home.pendingPrice"))}
                            </td>
                          ))}
                        </tr>
                        <tr data-row>
                          <td style={{ color: fg2, padding: "8px 12px 0 0", letterSpacing: "-0.1px" }}>{tx("home.valueForMoneyRank")}</td>
                          {compareList.map((p) => (
                            <td key={p.modelId} style={{ textAlign: "right", color: fg, fontFamily: SF_MONO, fontSize: "12px", padding: "8px 0 0 12px" }}>
                              #{p.valueRank}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontFamily: SF_TEXT, fontSize: "14px", color: fg3, textAlign: "center", padding: "32px 0", letterSpacing: "-0.15px" }}>{tx("home.compareNeedTwo")}</div>
                )}
              </Modal.Body>
              <Modal.Footer style={{ marginTop: "16px", paddingTop: "14px", borderTop: `1px solid ${divider}`, display: "flex", justifyContent: "flex-end" }}>
                <PillButton fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => setShowCompare(false)}>{tx("common.close")}</PillButton>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <Modal state={{ isOpen: showRegisterModel, setOpen: (open: boolean) => { if (open) setShowRegisterModel(true); else closeModelForm(); }, open: () => setShowRegisterModel(true), close: closeModelForm, toggle: () => { if (showRegisterModel) closeModelForm(); else setShowRegisterModel(true); } }}>
        <Modal.Backdrop variant="blur">
          <Modal.Container placement="center" size="lg" scroll="inside" className="flex items-center justify-center">
            <Modal.Dialog
              style={{
                background: card,
                borderRadius: "12px",
                boxShadow: shadow,
                padding: "16px 20px 18px",
                width: "min(640px, 94vw)",
              }}
            >
              <Modal.Header style={{ marginBottom: "16px" }}>
                <Modal.Heading
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "21px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "0.23px",
                    lineHeight: 1.19,
                  }}
                >{isEditingModel ? tx("home.editModel") : tx("home.registerModel")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body style={{ padding: 0 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <FieldLabel color={fg3}>{tx("home.nameRequired")}</FieldLabel>
                      <input
                        type="text"
                        value={rmName}
                        onChange={(e) => setRmName(e.target.value)}
                        placeholder="如 Qwen3-8B"
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>
                    <div>
                      <FieldLabel color={fg3}>{tx("home.vendorRequired")}</FieldLabel>
                      <input
                        type="text"
                        value={rmVendor}
                        onChange={(e) => setRmVendor(e.target.value)}
                        placeholder="如 Alibaba"
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel color={fg3}>{tx("home.seriesRequired")}</FieldLabel>
                    <input
                      type="text"
                      value={rmSeries}
                      onChange={(e) => setRmSeries(e.target.value)}
                      placeholder="如 Qwen3"
                      className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                    />
                  </div>

                  <div>
                    <FieldLabel color={fg3}>{tx("home.baseUrlRequired")}</FieldLabel>
                    <input
                      type="url"
                      value={rmBaseUrl}
                      onChange={(e) => setRmBaseUrl(e.target.value)}
                      placeholder="https://api.chinarouter.net/v1"
                      className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <FieldLabel color={fg3}>
                        {isEditingModel ? tx("home.apiKeyOptional") : tx("home.apiKeyRequired")}
                      </FieldLabel>
                      <input
                        type="password"
                        value={rmApiKey}
                        onChange={(e) => setRmApiKey(e.target.value)}
                        placeholder={isEditingModel ? (rmApiKeyHint || tx("home.apiKeyKeepHint")) : "sk-..."}
                        autoComplete="off"
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                      {isEditingModel && (
                        <div style={{ fontFamily: SF_TEXT, fontSize: "11px", color: fg4, marginTop: "6px" }}>
                          {tx("home.apiKeyKeepHint")}
                          {rmApiKeyHint ? ` · ${rmApiKeyHint}` : ""}
                        </div>
                      )}
                    </div>
                    <div>
                      <FieldLabel color={fg3}>{tx("home.modelNameRequired")}</FieldLabel>
                      <input
                        type="text"
                        value={rmModelName}
                        onChange={(e) => setRmModelName(e.target.value)}
                        placeholder="如 qwen3.8-flash"
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <FieldLabel color={fg3}>{tx("home.inputPriceRequired")}</FieldLabel>
                      <input
                        type="number"
                        value={rmInputPrice}
                        onChange={(e) => setRmInputPrice(e.target.value)}
                        placeholder="如 0.15"
                        min={0}
                        step="any"
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>
                    <div>
                      <FieldLabel color={fg3}>{tx("home.outputPriceRequired")}</FieldLabel>
                      <input
                        type="number"
                        value={rmOutputPrice}
                        onChange={(e) => setRmOutputPrice(e.target.value)}
                        placeholder="如 0.60"
                        min={0}
                        step="any"
                        className={inputClassName}
            style={inputBaseStyle(fg, inputBg, inputBorder)}
                      />
                    </div>
                  </div>

                  {rmError && (
                    <div
                      style={{
                        background: errorBg,
                        border: `1px solid ${errorBorder}`,
                        color: error,
                        fontFamily: SF_TEXT,
                        fontSize: "13px",
                        borderRadius: "10px",
                        padding: "10px 14px",
                      }}
                    >
                      {rmError}
                    </div>
                  )}
                </div>
              </Modal.Body>
              <Modal.Footer style={{ marginTop: "16px", paddingTop: "14px", borderTop: `1px solid ${divider}`, display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <PillButton fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={closeModelForm}>{tx("home.cancel")}</PillButton>
                <PillButton primary fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => void submitRegisterModel()} disabled={rmSubmitting}>
                  {rmSubmitting
                    ? (isEditingModel ? tx("home.saving") : tx("home.registering"))
                    : (isEditingModel ? tx("home.saveChanges") : tx("home.register"))}
                </PillButton>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>

      <Modal
        state={{
          isOpen: datasetDetail !== null,
          setOpen: (open: boolean) => {
            if (!open) setDatasetDetail(null);
          },
          open: () => {},
          close: () => setDatasetDetail(null),
          toggle: () => setDatasetDetail((prev) => (prev ? null : prev)),
        }}
      >
        <Modal.Backdrop variant="blur">
          <Modal.Container placement="center" size="md" className="flex items-center justify-center">
            <Modal.Dialog
              style={{
                background: card,
                borderRadius: "12px",
                boxShadow: shadow,
                padding: "16px 20px 18px",
              }}
            >
              <Modal.Header style={{ marginBottom: "12px" }}>
                <Modal.Heading
                  style={{
                    fontFamily: SF_DISPLAY,
                    fontSize: "21px",
                    fontWeight: 600,
                    color: fg,
                    letterSpacing: "0.23px",
                    lineHeight: 1.19,
                  }}
                >
                  {datasetDetail?.name || tx("home.datasetsDetailTitle")}
                </Modal.Heading>
              </Modal.Header>
              <Modal.Body style={{ padding: 0 }}>
                {datasetDetail && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5" style={{ flex: 1 }}>
                        <Badge bg={badgeBg} color={fg2} mono>
                          v{datasetDetail.version}
                        </Badge>
                        <Badge bg={badgeBg} color={fg2}>
                          {tx(domainI18nKey(datasetDetail.domain)) === tx("home.domain.unknown")
                            ? datasetDetail.domain
                            : tx(domainI18nKey(datasetDetail.domain))}
                        </Badge>
                      </div>
                      {datasetDetail.isNew && (
                        <Badge bg={accent} color={accentFg}>
                          {tx("home.datasetNewBadge")}
                        </Badge>
                      )}
                    </div>
                    <div style={{ fontFamily: SF_MONO, fontSize: 12, color: fg3 }}>
                      {datasetDetail.snapshot}
                    </div>
                    <div style={{ fontFamily: SF_TEXT, fontSize: 14, color: fg2, letterSpacing: "-0.22px", lineHeight: 1.5 }}>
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
                      }}
                    >
                      <span>{tx("home.samples", { count: formatCount(datasetDetail.sampleCount) })}</span>
                      <span
                        className="inline-flex items-center justify-center gap-1.5"
                        title={tx("home.datasetViews", { n: formatCount(datasetDetail.viewCount ?? 0) })}
                      >
                        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        {formatCount(datasetDetail.viewCount ?? 0)}
                      </span>
                      <span
                        className="inline-flex items-center justify-end gap-1.5"
                        title={tx("home.datasetUpdatedAt", {
                          date: formatDatasetDate(datasetDetail.updatedAt || datasetDetail.createdAt),
                        })}
                      >
                        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                        {formatDatasetDate(datasetDetail.updatedAt || datasetDetail.createdAt)}
                      </span>
                    </div>
                  </div>
                )}
              </Modal.Body>
              <Modal.Footer style={{ marginTop: "16px", paddingTop: "14px", borderTop: `1px solid ${divider}`, display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <PillButton fg={fg} fg3={fg3} accent={accent} accentFg={accentFg} divider={divider} onClick={() => setDatasetDetail(null)}>
                  {tx("common.close")}
                </PillButton>
                <PillButton
                  primary
                  fg={fg}
                  fg3={fg3}
                  accent={accent}
                  accentFg={accentFg}
                  divider={divider}
                  onClick={() => {
                    const id = datasetDetail?.id;
                    setDatasetDetail(null);
                    if (id != null) void openCreateTask({ datasetId: id });
                  }}
                >
                  {tx("home.createTaskFromDataset")}
                </PillButton>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  );
}
