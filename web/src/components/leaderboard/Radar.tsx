import { useEffect, useRef, useState } from "react";
import type { TranslateFn } from "@/i18n";
import { dimensions, domainLabel, numberText, score, type Row } from "./boardData";
import { report, colors, label, type Context } from "./report";

function draw(ctx: Context, axes: string[], group: Row[], t: TranslateFn, active = -1) {
  const n = axes.length;
  const point = (i: number, r: number) => {
    const a = (i * 2 * Math.PI) / n;
    return [210 + Math.sin(a) * r, 161 - Math.cos(a) * r] as const;
  };
  const shape = (radius: number[], stroke: string, fill: string, width: number) => {
    ctx.beginPath();
    radius.forEach((r, i) => ctx.lineTo(...point(i, r)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.save();
  for (const r of [120, 90, 60, 30])
    shape(
      axes.map(() => r),
      "#d8dfe2",
      r === 120 ? "#f2f5f6" : "transparent",
      1,
    );
  axes.forEach((id, i) => {
    ctx.beginPath();
    ctx.moveTo(210, 161);
    ctx.lineTo(...point(i, 120));
    ctx.stroke();
    const [x, y] = point(i, 143);
    label(
      ctx,
      domainLabel(id, t),
      x,
      y,
      Math.max(62, Math.min(95, (210 - Math.abs(210 - x)) * 1.78)),
      14,
      "#444d59",
      600,
      "center",
    );
  });
  label(ctx, "50", 195, 101, 24, 10, "#78818d");
  group.forEach(({ p }, i) => {
    const color = colors[i];
    ctx.globalAlpha = active === -1 || active === i ? 1 : 0.15;
    const points = axes.map((k) => score(p, k)! * 1.2);
    ctx.setLineDash([[], [7, 3], [2, 3], [9, 2, 3, 2]][i]);
    shape(points, color, color + "11", active === i ? 3 : 2);
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    points.forEach((r, k) => {
      ctx.beginPath();
      ctx.arc(...point(k, r), 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  });
  ctx.restore();
}

export function Radar({
  left,
  right,
  rows,
  t,
  filters,
  dimension,
}: {
  left: Row;
  right: Row;
  rows: Row[];
  t: TranslateFn;
  filters: string;
  dimension: string;
}) {
  const [extras, setExtras] = useState<string[]>([]);
  const [hover, setHover] = useState(-1);
  const [selected, setSelected] = useState("");
  const ref = useRef<HTMLCanvasElement>(null);
  const rest = rows.filter((m) => m.p.modelId !== left.p.modelId && m.p.modelId !== right.p.modelId);
  const group = [left, right, ...rest.filter((m) => extras.includes(m.p.modelId))];
  const active = hover < 0 ? group.findIndex((m) => m.p.modelId === selected) : hover;
  const choices = rest.filter((m) => !extras.includes(m.p.modelId));
  const fields = dimensions(group.map((m) => m.p));
  const axes = fields.filter((id) =>
    group.every((m) => {
      const v = score(m.p, id);
      return v != null && v >= 0 && v <= 100;
    }),
  );
  const enough = axes.length >= 3;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(3, 0, 0, 3, 0, 0);
    ctx.clearRect(0, 0, 420, 322);
    draw(ctx, axes, group, t, active < group.length ? active : -1);
  });
  function save() {
    report(
      t("guide.radar") + "   /   " + domainLabel(dimension, t),
      t("guide.radarCount", { n: group.length }) + "    /    " + filters,
      t,
      (ctx) => {
        ctx.save();
        ctx.translate(18, 162);
        ctx.scale(1.14, 1.14);
        draw(ctx, axes, group, t);
        ctx.restore();
        group.forEach((m, i) =>
          label(
            ctx,
            String.fromCharCode(65 + i) + "   " + m.p.name,
            530 + (i % 2) * 254,
            160 + Math.floor(i / 2) * 36,
            240,
            17,
            colors[i],
            600,
          ),
        );
        const gap = Math.min(42, 290 / axes.length);
        const col = (i: number) => 690 + (335 * (i + 0.5)) / group.length;
        group.forEach((_, i) =>
          label(ctx, String.fromCharCode(65 + i), col(i), 240, 66, 15, colors[i], 700, "center"),
        );
        axes.forEach((id, i) => {
          const y = 244 + (i + 0.65) * gap;
          ctx.fillStyle = i % 2 ? "#fff" : "#f4f6f7";
          ctx.fillRect(520, y - gap / 2, 510, gap);
          label(ctx, domainLabel(id, t), 534, y, 145, 15, "#333b47", 600);
          group.forEach((m, j) =>
            label(ctx, numberText(score(m.p, id), 2), col(j), y, 79, 16, colors[j], 600, "center"),
          );
        });
        label(ctx, t("guide.chartNote"), 530, 574, 500, 14);
      },
    );
  }
  return (
    <section className="op-radar">
      <div className="op-line">
        <h3>{t("guide.radar")}</h3>
        <button className="op-round op-png" disabled={!enough} onClick={save}>
          ↓ {t("guide.download")}
        </button>
      </div>
      <div className="op-radar-layout">
        {enough ? (
          <canvas
            width="1260"
            height="966"
            ref={ref}
            role="img"
            aria-label={t("guide.covered", { n: axes.length })}
          />
        ) : (
          <p className="op-note">{t("guide.insufficient")}</p>
        )}
        <div className="op-roster">
          <small>{t("guide.shown", { n: group.length })}</small>
          {group.map((m, i) => (
            <div
              key={m.p.modelId}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(-1)}
              className="op-roster-line"
            >
              <button
                type="button"
                className="op-highlight"
                aria-pressed={selected === m.p.modelId}
                onClick={() => {
                  setHover(-1);
                  setSelected(selected === m.p.modelId ? "" : m.p.modelId);
                }}
              >
                <b style={{ backgroundColor: colors[i] }}>{String.fromCharCode(65 + i)}</b>
                <span title={m.p.name}>{m.p.name}</span>
              </button>
              {i > 1 && (
                <button
                  aria-label={t("guide.remove", { name: m.p.name })}
                  onClick={() => {
                    setHover(-1);
                    setExtras(
                      group
                        .slice(2)
                        .filter((r) => r !== m)
                        .map((r) => r.p.modelId),
                    );
                  }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {choices.length > 0 && group.length < 4 && (
            <select
              aria-label={t("guide.extra")}
              value=""
              onChange={(e) => {
                if (e.target.value) setExtras([...group.slice(2).map((m) => m.p.modelId), e.target.value]);
              }}
            >
              <option value="">＋ {t("guide.extra")}</option>
              {choices.map((m) => (
                <option key={m.p.modelId} value={m.p.modelId}>
                  {m.p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      <p className="op-note">
        {enough ? t("guide.chartNote") + " " + t("guide.focusLine") + " " : ""}
        {t("guide.legendHint")}
      </p>
      {fields.length > 0 && (
        <table aria-label={t("guide.group")}>
          <thead>
            <tr>
              <th>{t("board.domain")}</th>
              {group.map((m, i) => (
                <th key={m.p.modelId} title={m.p.name}>
                  {String.fromCharCode(65 + i)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((id) => (
              <tr key={id} data-focus={dimension === id}>
                <td>{domainLabel(id, t)}</td>
                {group.map((m) => (
                  <td key={m.p.modelId}>{numberText(score(m.p, id), 2)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
