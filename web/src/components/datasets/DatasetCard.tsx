"use client";

import React, { useMemo } from "react";
import type { DatasetItem } from "@/api/graphql";
import type { DesignTokens } from "@/utils/tokens";
import { SF_DISPLAY, SF_MONO, SF_TEXT } from "@/utils/tokens";
import { domainI18nKey } from "@/utils/domainLabels";
import {
  DATASET_TAG_OPTIONS,
  resolveDatasetTags,
} from "@/utils/datasetTaxonomy";

const TYPE = {
  title: { fontSize: "15px", letterSpacing: "-0.3px", lineHeight: 1.25 },
  body: { fontSize: "14px", letterSpacing: "-0.22px", lineHeight: 1.43 },
  label: { fontSize: "12px", letterSpacing: "-0.12px", lineHeight: 1.33 },
  micro: { fontSize: "11px", letterSpacing: "-0.08px", lineHeight: 1.3 },
} as const;

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export function formatDatasetDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function TagChip({
  children,
  bg,
  color,
  mono,
}: {
  children: React.ReactNode;
  bg: string;
  color: string;
  mono?: boolean;
}) {
  return (
    <span
      className="inline-flex items-center"
      style={{
        fontFamily: mono ? SF_MONO : SF_TEXT,
        fontSize: TYPE.label.fontSize,
        fontWeight: 600,
        letterSpacing: "0.04em",
        color,
        background: bg,
        borderRadius: 980,
        padding: "4px 10px",
        whiteSpace: "nowrap",
        lineHeight: TYPE.label.lineHeight,
      }}
    >
      {children}
    </span>
  );
}

function EyeIcon({ color }: { color: string }) {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ClockIcon({ color }: { color: string }) {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export interface DatasetCardProps {
  dataset: DatasetItem;
  tokens: DesignTokens;
  t: (key: string, params?: Record<string, string | number>) => string;
  onClick?: () => void;
  /** 外层动画容器由调用方处理时，可关闭内置按钮包装 */
  asDiv?: boolean;
}

export default function DatasetCard({
  dataset: d,
  tokens,
  t,
  onClick,
  asDiv = false,
}: DatasetCardProps) {
  const { fg, fg2, fg3, badgeBg, card, surface1, shadow, isDark } = tokens;
  const panelBg = isDark ? surface1 : card;
  const newColor = isDark ? "#f87171" : "#dc2626";
  const sourceColor = isDark ? "#4ade80" : "#16a34a";

  const { tagChips, sourceLabel } = useMemo(() => {
    const tags = resolveDatasetTags({
      name: d.name,
      domain: d.domain,
      domainKey: d.domainKey,
      tags: d.tags,
    });
    const chips: { id: string; label: string; mono?: boolean }[] = [
      { id: `v-${d.version}`, label: `v${d.version}`, mono: true },
    ];
    const domainLabel =
      t(domainI18nKey(d.domain)) === t("home.domain.unknown")
        ? d.domain
        : t(domainI18nKey(d.domain));
    chips.push({ id: `dom-${d.domain}`, label: domainLabel });

    const sourceId = tags.source[0];
    const sourceOpt = sourceId
      ? DATASET_TAG_OPTIONS.source.find((o) => o.id === sourceId)
      : undefined;
    const source = sourceOpt ? t(sourceOpt.i18nKey) : "";

    for (const id of [...tags.target, ...tags.subject, ...tags.core].slice(0, 4)) {
      const opt =
        DATASET_TAG_OPTIONS.target.find((o) => o.id === id) ||
        DATASET_TAG_OPTIONS.subject.find((o) => o.id === id) ||
        DATASET_TAG_OPTIONS.core.find((o) => o.id === id);
      if (opt) chips.push({ id: `${opt.id}`, label: t(opt.i18nKey) });
    }
    return { tagChips: chips, sourceLabel: source };
  }, [d, t]);

  const metaRow = (
    <div
      style={{
        marginTop: "auto",
        display: "grid",
        gridTemplateColumns: "1fr 1fr 1fr",
        gap: 8,
        alignItems: "center",
        minHeight: 28,
      }}
    >
      <div
        style={{
          fontFamily: SF_TEXT,
          fontSize: TYPE.label.fontSize,
          color: fg3,
          letterSpacing: TYPE.label.letterSpacing,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
        title={t("home.samples", { count: formatCount(d.sampleCount) })}
      >
        {t("home.samples", { count: formatCount(d.sampleCount) })}
      </div>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 5,
          fontFamily: SF_TEXT,
          fontSize: TYPE.label.fontSize,
          color: fg3,
          letterSpacing: TYPE.label.letterSpacing,
          whiteSpace: "nowrap",
        }}
        title={t("home.datasetViews", { n: formatCount(d.viewCount ?? 0) })}
      >
        <EyeIcon color={fg3} />
        <span>{formatCount(d.viewCount ?? 0)}</span>
      </div>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 5,
          fontFamily: SF_TEXT,
          fontSize: TYPE.label.fontSize,
          color: fg3,
          letterSpacing: TYPE.label.letterSpacing,
          whiteSpace: "nowrap",
        }}
        title={t("home.datasetUpdatedAt", {
          date: formatDatasetDate(d.updatedAt || d.createdAt),
        })}
      >
        <ClockIcon color={fg3} />
        <span>{formatDatasetDate(d.updatedAt || d.createdAt)}</span>
      </div>
    </div>
  );

  const body = (
    <div
      style={{
        background: panelBg,
        boxShadow: shadow,
        borderRadius: 12,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        flex: 1,
        overflow: "hidden",
      }}
      className="workspace-panel lift-card"
    >
      <div
        style={{
          padding: 20,
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minHeight: 220,
          boxSizing: "border-box",
          gap: 0,
        }}
      >
        <div
          className="flex items-start gap-2"
          style={{ marginBottom: 10, minHeight: 24 }}
        >
          <div
            style={{
              flex: "1 1 auto",
              minWidth: 0,
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: "4px 8px",
            }}
          >
            <span
              style={{
                fontFamily: SF_DISPLAY,
                fontSize: TYPE.title.fontSize,
                fontWeight: 600,
                color: fg,
                letterSpacing: TYPE.title.letterSpacing,
                lineHeight: TYPE.title.lineHeight,
              }}
            >
              {d.name}
            </span>
            {d.isNew && (
              <span
                style={{
                  fontFamily: SF_TEXT,
                  fontSize: TYPE.label.fontSize,
                  fontWeight: 700,
                  color: newColor,
                  letterSpacing: "0.02em",
                  lineHeight: TYPE.title.lineHeight,
                  whiteSpace: "nowrap",
                }}
              >
                {t("home.datasetNewBadge")}
              </span>
            )}
          </div>
          {sourceLabel && (
            <span
              style={{
                fontFamily: SF_TEXT,
                fontSize: TYPE.label.fontSize,
                fontWeight: 700,
                color: sourceColor,
                letterSpacing: "0.02em",
                lineHeight: TYPE.title.lineHeight,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {sourceLabel}
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-2 flex-wrap"
          style={{ marginBottom: 10, minHeight: 28 }}
        >
          {tagChips.map((chip) => (
            <TagChip key={chip.id} bg={badgeBg} color={fg2} mono={chip.mono}>
              {chip.label}
            </TagChip>
          ))}
        </div>

        <div
          style={{
            fontFamily: SF_MONO,
            fontSize: TYPE.micro.fontSize,
            color: fg3,
            marginBottom: 10,
            letterSpacing: TYPE.micro.letterSpacing,
          }}
        >
          {d.snapshot}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: TYPE.body.fontSize,
            color: fg2,
            letterSpacing: TYPE.body.letterSpacing,
            marginBottom: 12,
            lineHeight: TYPE.body.lineHeight,
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            flex: 1,
            minHeight: "4.3em",
          }}
        >
          {d.description}
        </div>
        {metaRow}
      </div>
    </div>
  );

  if (asDiv) {
    return (
      <div
        role={onClick ? "button" : undefined}
        tabIndex={onClick ? 0 : undefined}
        onClick={onClick}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={onClick ? "workspace-focusable" : undefined}
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          cursor: onClick ? "pointer" : "default",
        }}
      >
        {body}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="workspace-focusable"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        textAlign: "left",
        padding: 0,
        border: "none",
        background: "transparent",
        cursor: "pointer",
      }}
    >
      {body}
    </button>
  );
}
