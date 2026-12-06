"use client";

import React from "react";
import { motion } from "framer-motion";
import { vendorBrandColor, vendorLogoSrc } from "@/utils/vendorLogos";

export interface GraphVendorMarkProps {
  id: string | number;
  vendor: string;
  /** 模型名等 hint，厂商字段缺失时用于 Logo 兜底匹配 */
  nameHint?: string;
  cx: number;
  cy: number;
  /** 半径（像素） */
  r: number;
  selected?: boolean;
  hovered?: boolean;
  onFrontier?: boolean;
  accent: string;
  pareto: string;
  ring: string;
  index?: number;
  ease?: [number, number, number, number];
  onEnter?: () => void;
  onLeave?: () => void;
  onClick?: () => void;
}

/**
 * 评分图谱点位：厂商 Logo 圆形标记（对齐 OpenCompass「模型选型参考」风格）
 */
export default function GraphVendorMark({
  id,
  vendor,
  nameHint,
  cx,
  cy,
  r,
  selected = false,
  hovered = false,
  onFrontier = false,
  accent,
  pareto,
  ring,
  index = 0,
  ease = [0.25, 0.4, 0.25, 1],
  onEnter,
  onLeave,
  onClick,
}: GraphVendorMarkProps) {
  const brand = vendorBrandColor(vendor, nameHint);
  const clipId = `vendor-clip-${String(id)}`;
  const stroke = selected ? accent : onFrontier ? pareto : ring;
  const strokeW = selected || onFrontier || hovered ? 2.25 : 1.25;
  const glowR = r + (hovered ? 10 : selected ? 8 : 0);
  const inset = Math.max(0.5, r * 0.08);

  return (
    <motion.g
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, delay: 0.1 + index * 0.025, ease }}
      style={{ transformOrigin: `${cx}px ${cy}px` }}
    >
      {glowR > r && (
        <circle
          cx={cx}
          cy={cy}
          r={glowR}
          fill={brand}
          fillOpacity={hovered ? 0.2 : 0.12}
          style={{ pointerEvents: "none" }}
        />
      )}

      <defs>
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={Math.max(1, r - 0.5)} />
        </clipPath>
      </defs>

      {/* 底托，保证浅色 Logo 在暗底上可读 */}
      <circle cx={cx} cy={cy} r={r} fill="#ffffff" />

      <image
        href={vendorLogoSrc(vendor, nameHint)}
        x={cx - r + inset}
        y={cy - r + inset}
        width={(r - inset) * 2}
        height={(r - inset) * 2}
        clipPath={`url(#${clipId})`}
        preserveAspectRatio="xMidYMid meet"
        style={{ pointerEvents: "none" }}
      />

      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeW}
        strokeOpacity={selected || onFrontier ? 1 : 0.92}
        style={{ pointerEvents: "none" }}
      />

      {/* 命中区域 */}
      <circle
        cx={cx}
        cy={cy}
        r={r + 3}
        fill="transparent"
        style={{
          cursor: "pointer",
          filter: hovered ? `drop-shadow(0 4px 10px ${brand}66)` : undefined,
        }}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        onClick={onClick}
      />
    </motion.g>
  );
}

export function VendorLegendDot({
  vendor,
  nameHint,
  size = 16,
}: {
  vendor: string;
  nameHint?: string;
  size?: number;
}) {
  return (
    <span
      aria-hidden
      title={vendor}
      style={{
        display: "inline-flex",
        width: size,
        height: size,
        borderRadius: "50%",
        overflow: "hidden",
        background: "#fff",
        boxShadow: "0 0 0 1px rgba(127,127,127,0.22)",
        flexShrink: 0,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={vendorLogoSrc(vendor, nameHint)}
        alt=""
        width={size}
        height={size}
        style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
      />
    </span>
  );
}
