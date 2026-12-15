import { savePlot } from "./report";
import { useState } from "react";
import type { TranslateFn } from "@/i18n";
import { amount, numberText, projection, type Row, type Axis } from "./boardData";

export type PlotProps = {
  rows: Row[];
  axis: Axis;
  onAxis: (axis: Axis) => void;
  t: TranslateFn;
  onSelect: (row: Row) => void;
  active?: string;
  onActive: (id?: string) => void;
  onExpand?: () => void;
  best?: string;
  value?: string;
  valueLabel?: string;
  domain: string;
  filters: string;
  total: number;
};

export function Distribution({
  rows,
  axis,
  onAxis,
  t,
  onSelect,
  onActive,
  onExpand,
  active,
  best,
  value,
  valueLabel,
  domain,
  filters,
}: PlotProps) {
  const { dots, line } = projection(rows, axis);
  const [focus, setFocus] = useState<string>();
  const cost = axis === "costPerTask";
  const xMax = Math.max(0, ...dots.map((d) => d.x)) || 1;
  const yMin = Math.floor(Math.min(95, ...dots.map((d) => d.value)) / 5) * 5;
  const yMax = Math.max(100, ...dots.map((d) => d.value));
  const x = (n: number) => 2 + (n / xMax) * 96;
  const y = (n: number) => 3 + ((yMax - n) / (yMax - yMin)) * 94;
  const path = line.map((p, i) => (i ? `H${x(p.x)} V${y(p.value)}` : `M${x(p.x)},${y(p.value)}`)).join(" ");
  const selected = dots.find((d) => d.p.modelId === (active ?? focus));
  const unit = cost ? t("home.costPerTask") + " (USD)" : t("home.latencyP50") + " (ms)";
  const label = (v: number) => (cost ? amount(v) : numberText(v, 0));
  const count = rows.length - dots.length;
  return (
    <section className="op-plot op-box">
      <div className="op-line">
        <h3>{onExpand ? t("board.chart") : "↑ " + domain}</h3>
        <div className="op-actions">
          <div className="op-switch" aria-label={unit} role="group">
            <button aria-pressed={cost} onClick={() => onAxis("costPerTask")}>
              {t("home.costShort")}
            </button>
            <button aria-pressed={!cost} onClick={() => onAxis("latencyP50")}>
              {t("home.sortByLatency")}
            </button>
          </div>
          {!onExpand && (
            <button
              className="op-round op-png"
              disabled={!dots.length}
              onClick={() => savePlot(rows, axis, domain, filters, unit, t)}
            >
              ↓ {t("guide.download")}
            </button>
          )}
          {onExpand && (
            <button className="op-zoom" aria-label={t("board.expand")} onClick={onExpand}>
              ⤢
            </button>
          )}
        </div>
      </div>
      {dots.length === 0 ? (
        <p className="op-empty">{t("board.noAxis", { axis: unit })}</p>
      ) : (
        <>
          <div className="op-canvas" role="group" aria-label={unit}>
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
              {Array.from({ length: 5 }, (_, i) => (
                <path key={i} d={`M0 ${3 + i * 23.5}h100M${2 + i * 24} 3v94`} />
              ))}
              {line.length > 1 && <path className="op-front" d={path} />}
            </svg>
            {[0, 0.5, 1].map((f) => (
              <span key={f} className="op-y" style={{ top: `${3 + 94 * f}%` }}>
                {Number((yMax - (yMax - yMin) * f).toFixed(1))}
              </span>
            ))}
            {[0, 0.5, 1].map((f) => (
              <span key={f} className="op-x" style={{ left: `${2 + 96 * f}%` }}>
                {f ? label(xMax * f) : "0"}
              </span>
            ))}
            {dots.map((m) => {
              const id = m.p.modelId;
              const title = `${m.p.name} · ${numberText(m.value)} · ${label(m.x)}${cost ? "" : " ms"}`;
              return (
                <button
                  className="op-dot"
                  key={id}
                  data-kind={id === best ? "best" : id === value ? "value" : ""}
                  aria-label={title}
                  data-active={selected?.p.modelId === id}
                  style={{ left: x(m.x) + "%", top: y(m.value) + "%" }}
                  onMouseEnter={() => onActive(id)}
                  onMouseLeave={() => onActive()}
                  onFocus={() => {
                    setFocus(id);
                    onActive(id);
                  }}
                  onBlur={() => {
                    setFocus(undefined);
                    onActive();
                  }}
                  onClick={() => onSelect(m)}
                />
              );
            })}
            {selected && (
              <>
                <div className="op-guide-x" style={{ left: x(selected.x) + "%" }} />
                <div className="op-guide-y" style={{ top: y(selected.value) + "%" }} />
                <div className="op-tip" style={{ top: y(selected.value) > 50 ? "6%" : "65%" }}>
                  <b>
                    {selected.p.name} · {numberText(selected.value)}
                  </b>{" "}
                  {label(selected.x)}
                  {!cost && " ms"}
                </div>
              </>
            )}
          </div>
          <div className="op-axis">{unit} →</div>
          <div className="op-legend">
            {best && dots.some((m) => m.p.modelId === best) && (
              <span data-kind="best">{t("board.high")}</span>
            )}
            {value && value !== best && dots.some((m) => m.p.modelId === value) && (
              <span data-kind="value">{valueLabel ?? t("home.sortByValue")}</span>
            )}
            {line.length > 1 && <span>{t("board.boundary")}</span>}
          </div>
          {count > 0 && <p className="op-note">{t("board.omit", { n: count })}</p>}
          {!onExpand && (
            <>
              <p className="op-note">{t("board.boundaryHelp")}</p>
              <div className="op-plot-list">
                {dots.map((m) => (
                  <button key={m.p.modelId} onClick={() => onSelect(m)}>
                    <b>{m.p.name}</b>
                    <span>
                      {numberText(m.value)} · {label(m.x)}
                      {!cost && " ms"}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
