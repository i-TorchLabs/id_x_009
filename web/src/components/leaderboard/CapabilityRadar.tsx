"use client";

import React, { useMemo } from "react";
import type { DomainScore } from "@/api/graphql";
import { DOMAIN_ORDER, domainI18nKey, domainScoreOf, type DomainKey } from "@/utils/domainLabels";
import { SF_TEXT } from "@/utils/tokens";

interface CapabilityRadarProps {
  domainScores: DomainScore[];
  fg: string;
  fg3: string;
  accent: string;
  t: (key: string) => string;
  size?: number;
}

/** 六域能力雷达（STANDARD-UI：单色描边/填充，无第二色相） */
export function CapabilityRadar({
  domainScores,
  fg,
  fg3,
  accent,
  t,
  size = 200,
}: CapabilityRadarProps) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.36;

  const values = useMemo(
    () =>
      DOMAIN_ORDER.map((key) => {
        const s = domainScoreOf(domainScores, key);
        return Math.max(0, Math.min(100, s ?? 0)) / 100;
      }),
    [domainScores],
  );

  const angleAt = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / DOMAIN_ORDER.length;
  const pointAt = (i: number, ratio: number) => {
    const a = angleAt(i);
    return [cx + r * ratio * Math.cos(a), cy + r * ratio * Math.sin(a)] as const;
  };

  const poly = values
    .map((v, i) => {
      const [x, y] = pointAt(i, v);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: "block", margin: "0 auto" }}>
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={DOMAIN_ORDER.map((_, i) => {
            const [x, y] = pointAt(i, ring);
            return `${x},${y}`;
          }).join(" ")}
          fill="none"
          stroke={fg}
          strokeOpacity={0.1}
          strokeWidth={1}
        />
      ))}
      {DOMAIN_ORDER.map((_, i) => {
        const [x, y] = pointAt(i, 1);
        return (
          <line
            key={`axis-${i}`}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke={fg}
            strokeOpacity={0.12}
            strokeWidth={1}
          />
        );
      })}
      <polygon
        points={poly}
        fill={accent}
        fillOpacity={0.12}
        stroke={accent}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      {values.map((v, i) => {
        const [x, y] = pointAt(i, v);
        return <circle key={`dot-${i}`} cx={x} cy={y} r={3} fill={accent} />;
      })}
      {DOMAIN_ORDER.map((key: DomainKey, i) => {
        const [x, y] = pointAt(i, 1.18);
        const label = t(domainI18nKey(key));
        return (
          <text
            key={`lab-${key}`}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            style={{
              fontFamily: SF_TEXT,
              fontSize: 10,
              fill: fg3,
              letterSpacing: "-0.08px",
            }}
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}
