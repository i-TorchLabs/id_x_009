"use client";

import React, { useMemo } from "react";
import type { ScorePoint } from "@/api/graphql";
import type { DesignTokens } from "@/utils/tokens";
import { SF_DISPLAY, SF_TEXT } from "@/utils/tokens";

export interface LeaderboardHeroProps {
  points: ScorePoint[];
  tokens: DesignTokens;
  t: (key: string, params?: Record<string, string | number>) => string;
}

export default function LeaderboardHero({ points, tokens, t }: LeaderboardHeroProps) {
  const { fg, fg3, accent, accentFg, isDark } = tokens;

  const vendors = useMemo(() => {
    const list = [...new Set(points.map((p) => p.vendor).filter(Boolean))].sort();
    return list.slice(0, 6);
  }, [points]);

  const vendorLine =
    vendors.length > 0
      ? t("home.heroVendors", { list: vendors.join(", ") })
      : t("home.heroVendorsFallback");

  return (
    <div
      className="leaderboard-hero"
      style={{
        position: "relative",
        overflow: "hidden",
        borderRadius: 12,
        padding: "clamp(18px, 2.2vw, 22px) clamp(18px, 2.4vw, 24px)",
        background: isDark
          ? "linear-gradient(135deg, #141416 0%, #1c1c1e 48%, #0a0a0a 100%)"
          : "linear-gradient(135deg, #1d1d1f 0%, #2c2c2e 45%, #111113 100%)",
        color: "#ffffff",
        minHeight: "clamp(128px, 18vw, 148px)",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        gap: "clamp(14px, 2vw, 20px)",
        alignItems: "center",
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage: "radial-gradient(ellipse at 28% 42%, #000 18%, transparent 72%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at 28% 42%, #000 18%, transparent 72%)",
          pointerEvents: "none",
        }}
      />

      <div style={{ position: "relative", zIndex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.48)",
            marginBottom: 6,
          }}
        >
          {t("home.heroEyebrow")}
        </div>
        <div
          style={{
            fontFamily: SF_DISPLAY,
            fontSize: "clamp(24px, 2.8vw, 30px)",
            fontWeight: 600,
            letterSpacing: "-0.45px",
            lineHeight: 1.12,
            marginBottom: 8,
          }}
        >
          {t("home.heroTitle")}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 13,
            letterSpacing: "-0.16px",
            lineHeight: 1.45,
            color: "rgba(255,255,255,0.68)",
            maxWidth: 520,
          }}
        >
          {t("home.heroBody")}
        </div>
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 1,
          background: isDark ? "rgba(255,255,255,0.08)" : "#ffffff",
          color: isDark ? "#ffffff" : fg,
          borderRadius: 12,
          padding: "16px 18px",
          minWidth: 156,
          boxShadow: isDark
            ? "0 12px 36px rgba(0,0,0,0.32)"
            : "0 14px 36px rgba(0,0,0,0.2)",
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 11,
            fontWeight: 600,
            color: isDark ? "rgba(255,255,255,0.55)" : fg3,
            letterSpacing: "-0.08px",
          }}
        >
          {t("home.heroModelCountLabel")}
        </div>
        <div
          style={{
            fontFamily: SF_DISPLAY,
            fontSize: 36,
            fontWeight: 600,
            letterSpacing: "-0.7px",
            lineHeight: 1,
            color: isDark ? "#ffffff" : fg,
          }}
        >
          {points.length}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 11,
            color: isDark ? "rgba(255,255,255,0.48)" : fg3,
            letterSpacing: "-0.08px",
            lineHeight: 1.35,
            maxWidth: 180,
          }}
        >
          {vendorLine}
        </div>
        <div
          style={{
            marginTop: 6,
            alignSelf: "flex-start",
            fontFamily: SF_TEXT,
            fontSize: 11,
            fontWeight: 600,
            color: accentFg,
            background: accent,
            borderRadius: 980,
            padding: "4px 10px",
          }}
        >
          {t("home.heroLiveBadge")}
        </div>
      </div>
    </div>
  );
}
