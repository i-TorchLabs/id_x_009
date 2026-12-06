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
        padding: "clamp(16px, 2.4vw, 24px)",
        background: isDark
          ? "linear-gradient(135deg, #141416 0%, #1c1c1e 48%, #0a0a0a 100%)"
          : "linear-gradient(135deg, #1d1d1f 0%, #2c2c2e 45%, #111113 100%)",
        color: "#ffffff",
        minHeight: "clamp(140px, 22vw, 160px)",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        gap: "clamp(12px, 2vw, 20px)",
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
            "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage: "radial-gradient(ellipse at 30% 40%, #000 20%, transparent 70%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at 30% 40%, #000 20%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <div style={{ position: "relative", zIndex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.48)",
            marginBottom: 8,
          }}
        >
          {t("home.heroEyebrow")}
        </div>
        <div
          style={{
            fontFamily: SF_DISPLAY,
            fontSize: "clamp(26px, 3.2vw, 34px)",
            fontWeight: 600,
            letterSpacing: "-0.5px",
            lineHeight: 1.12,
            marginBottom: 10,
          }}
        >
          {t("home.heroTitle")}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 14,
            letterSpacing: "-0.22px",
            lineHeight: 1.5,
            color: "rgba(255,255,255,0.72)",
            maxWidth: 560,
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
          padding: "18px 20px",
          minWidth: 168,
          boxShadow: isDark
            ? "0 12px 40px rgba(0,0,0,0.35)"
            : "0 16px 40px rgba(0,0,0,0.22)",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 12,
            fontWeight: 600,
            color: isDark ? "rgba(255,255,255,0.55)" : fg3,
            letterSpacing: "-0.12px",
          }}
        >
          {t("home.heroModelCountLabel")}
        </div>
        <div
          style={{
            fontFamily: SF_DISPLAY,
            fontSize: 40,
            fontWeight: 600,
            letterSpacing: "-0.8px",
            lineHeight: 1,
            color: isDark ? "#ffffff" : fg,
          }}
        >
          {points.length}
        </div>
        <div
          style={{
            fontFamily: SF_TEXT,
            fontSize: 12,
            color: isDark ? "rgba(255,255,255,0.48)" : fg3,
            letterSpacing: "-0.12px",
            lineHeight: 1.4,
            maxWidth: 200,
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
            color: isDark ? accentFg : accentFg,
            background: isDark ? accent : accent,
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
