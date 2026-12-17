"use client";

import React from "react";
import BoardFilterGroup from "./BoardFilterGroup";
import type { DesignTokens } from "@/utils/tokens";
import { SF_TEXT } from "@/utils/tokens";

export type TagOption = {
  id: string;
  label: string;
  icon?: React.ReactNode;
};

export type TagFilterGroup = {
  id: string;
  title: string;
  options: TagOption[];
  /** 单选：当前选中 id；空字符串表示「全部」 */
  selected?: string;
  onSelect?: (id: string) => void;
  /** 多选：当前选中 id 列表；空表示不限 */
  selectedIds?: string[];
  onToggle?: (id: string) => void;
  /** 多选时是否展示「全部」清除按钮 */
  showClearAll?: boolean;
  clearAllLabel?: string;
  onClearAll?: () => void;
};

export interface TagFilterSidebarProps {
  tokens: DesignTokens;
  title: string;
  groups: TagFilterGroup[];
  footer?: React.ReactNode;
}

function chipStyle(
  active: boolean,
  tokens: DesignTokens,
): React.CSSProperties {
  const { fg2, accent, accentFg, badgeBg } = tokens;
  return {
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
    whiteSpace: "nowrap",
    textAlign: "left",
  };
}

export default function TagFilterSidebar({
  tokens,
  title,
  groups,
  footer,
}: TagFilterSidebarProps) {
  const { fg3, divider } = tokens;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
      }}
    >
      <div className="workspace-panel-header" style={{ marginBottom: 16, flexShrink: 0 }}>
        <div className="workspace-panel-title">{title}</div>
      </div>

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        {groups.map((g) => {
          const multi = Array.isArray(g.selectedIds);
          if (!multi && ["vendor", "access", "frontier"].includes(g.id)) {
            return <BoardFilterGroup key={g.id} group={g} tokens={tokens} />;
          }
          return (
            <div key={g.id} data-filter={g.id}>
              <div
                style={{
                  fontFamily: SF_TEXT,
                  fontSize: 12,
                  fontWeight: 600,
                  color: fg3,
                  letterSpacing: "-0.12px",
                  marginBottom: 8,
                }}
              >
                {g.title}
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                {multi && g.showClearAll !== false && (
                  <button
                    type="button"
                    className="workspace-pill workspace-focusable"
                    onClick={() => g.onClearAll?.()}
                    style={chipStyle((g.selectedIds || []).length === 0, tokens)}
                  >
                    {g.clearAllLabel || "全部"}
                  </button>
                )}
                {!multi && g.showClearAll !== false && (
                  <button
                    type="button"
                    className="workspace-pill workspace-focusable"
                    onClick={() => g.onSelect?.("")}
                    style={chipStyle((g.selected || "") === "", tokens)}
                  >
                    {g.clearAllLabel || "全部"}
                  </button>
                )}
                {g.options.map((opt) => {
                  const active = multi
                    ? (g.selectedIds || []).includes(opt.id)
                    : g.selected === opt.id;
                  return (
                    <button
                      key={opt.id}
                      aria-pressed={active}
                      type="button"
                      className="workspace-pill workspace-focusable"
                      onClick={() =>
                        multi ? g.onToggle?.(opt.id) : g.onSelect?.(opt.id)
                      }
                      style={chipStyle(active, tokens)}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {footer && (
        <div
          style={{
            paddingTop: 16,
            marginTop: 16,
            borderTop: `1px solid ${divider}`,
            flexShrink: 0,
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
