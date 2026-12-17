"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/context/LocaleContext";
import { SF_TEXT, type DesignTokens } from "@/utils/tokens";
import { VendorLegendDot } from "./GraphVendorMark";
import type { TagFilterGroup } from "./TagFilterSidebar";
import "./boardFilterGroup.css";

const initialCount = 5;

export default function BoardFilterGroup({
  group,
  tokens,
}: {
  group: TagFilterGroup;
  tokens: DesignTokens;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const { options, selected = "", onSelect, title } = group;
  const vendors = group.id === "vendor";
  const canFold = vendors && options.length > initialCount;
  const visible = !canFold || expanded ? options : options.slice(0, initialCount);
  // Keep the active vendor in view when the list is folded.
  const picked = options.find((option) => option.id === selected);
  if (picked && !visible.includes(picked)) visible[initialCount - 1] = picked;
  const help = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (expanded) help.current?.scrollIntoView({ block: "nearest" });
  }, [expanded]);
  const choices = group.showClearAll === false
    ? visible
    : [{ id: "", label: group.clearAllLabel || t("home.all") }, ...visible];

  return (
    <div data-filter={group.id} className="op-filter-group" style={{ fontFamily: SF_TEXT }}>
      <div className="op-filter-heading" style={{ color: tokens.fg3 }}>
        {title}
        {canFold && (
          <button
            type="button"
            className="op-vendor-more"
            onClick={() => setExpanded(!expanded)}
            aria-controls={id}
            aria-expanded={expanded}
          >
            {expanded ? t("board.lessVendors") : t("board.moreVendors", { n: options.length })}
            <svg width="13" height="13" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        )}
        {group.id === "frontier" && (
          <button
            type="button"
            className="op-frontier-info"
            aria-label={t("board.frontierAbout")}
            aria-expanded={expanded}
            aria-controls={id + "-help"}
            onClick={() => setExpanded(!expanded)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5m0-9v.6" />
            </svg>
          </button>
        )}
      </div>
      <div className={vendors ? "op-vendor-grid" : "op-filter-segments"} role="group" aria-label={title} id={id}>
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            aria-pressed={choice.id === selected}
            onClick={() => onSelect?.(choice.id)}
          >
            {vendors && (choice.id ? (
              <VendorLegendDot vendor={choice.id} size={16} />
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 21V6l9-3v18M2 21h20M13 9h7v12M8 9h1m-1 4h1m-1 4h1m7-4h1m-1 4h1" />
              </svg>
            ))}
            <span>{choice.label}</span>
          </button>
        ))}
      </div>
      {group.id === "frontier" && (
        <p hidden={!expanded} id={id + "-help"} ref={help} className="op-frontier-help">
          {t("board.frontierHelp")}
        </p>
      )}
    </div>
  );
}
