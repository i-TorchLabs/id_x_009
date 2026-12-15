import { useState, useLayoutEffect, useRef } from "react";
import type { ScorePoint } from "@/api/graphql";
import { accessI18nKey } from "@/utils/domainLabels";
import type { TranslateFn } from "@/i18n";
import {
  amount,
  dimensions,
  domainLabel,
  numberText,
  positive,
  score,
  type BoardProps,
  type Row,
} from "./boardData";
import { Radar } from "./Radar";
import { Distribution, type PlotProps } from "./Distribution";
import { VendorLegendDot } from "./GraphVendorMark";

export type Panel =
  | { kind: "plot" }
  | { kind: "profile"; id: string }
  | { kind: "pair"; ids: [string, string] };
type Props = {
  board: BoardProps;
  plot: PlotProps;
  stack: Panel[];
  close: () => void;
  back: () => void;
  pair: (left: Row, right: Row) => void;
  update: (item: Panel) => void;
  filters: string;
};

export function Brand({ point }: { point: ScorePoint }) {
  return (
    <>
      <VendorLegendDot vendor={point.vendor} nameHint={point.name} size={21} />
      <span>{point.name}</span>
    </>
  );
}

function Comparison({
  left,
  right,
  rows,
  t,
  update,
  dimension,
  filters,
}: {
  dimension: string;
  filters: string;
  left: Row;
  right: Row;
  rows: Row[];
  t: TranslateFn;
  update: Props["update"];
}) {
  const [radar, setRadar] = useState(false);
  const a = left.p,
    b = right.p;
  const select = (index: number) => {
    const p = index ? b : a;
    const other = index ? a : b;
    return (
      <label className="op-choice">
        <small>{t(index ? "board.candidate" : "board.base")}</small>
        <b>
          <Brand point={p} />
        </b>
        <select
          value={p.modelId}
          aria-label={t(index ? "board.candidate" : "board.base")}
          onChange={(e) =>
            update({ kind: "pair", ids: index ? [a.modelId, e.target.value] : [e.target.value, b.modelId] })
          }
        >
          {rows.map(({ p: m }) => (
            <option key={m.modelId} value={m.modelId} disabled={m.modelId === other.modelId}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
    );
  };
  function metric(
    label: string,
    l: number | null,
    r: number | null,
    output: (n: number) => string,
    direction = 1,
  ) {
    const diff = l == null || r == null ? null : r - l;
    const sign = diff && l != null && r != null && output(l) !== output(r) ? Math.sign(diff) : 0;
    return (
      <div className="op-metric" key={label}>
        <span>{label}</span>
        <b className={sign * direction < 0 ? "adv" : ""}>{l == null ? "—" : output(l)}</b>
        <b className={sign * direction > 0 ? "adv" : ""}>{r == null ? "—" : output(r)}</b>
        <span>{diff === null ? "—" : !sign ? "0" : (sign > 0 ? "+" : "−") + output(Math.abs(diff))}</span>
      </div>
    );
  }
  const decimal = (n: number) => numberText(n, 2);
  const integer = (n: number) => numberText(n, 0);
  return (
    <>
      <div className="op-duo">
        {select(0)}
        <button
          className="op-round"
          aria-label={t("board.swap")}
          onClick={() => update({ kind: "pair", ids: [b.modelId, a.modelId] })}
        >
          ⇄
        </button>
        {select(1)}
      </div>
      <div className="op-line op-compare-switch">
        <div className="op-switch">
          <button aria-pressed={!radar} onClick={() => setRadar(false)}>
            {t("guide.detail")}
          </button>
          <button aria-pressed={radar} onClick={() => setRadar(true)}>
            {t("guide.radar")}
          </button>
        </div>
        <small>{t("guide.source")}</small>
      </div>
      <div hidden={!radar}>
        <Radar {...{ left, right, rows, t, filters, dimension }} />
      </div>
      <div hidden={radar}>
        <div className="op-metric op-key">
          <span>{t("board.measure")}</span>
          <span>{t("board.base")}</span>
          <span>{t("board.candidate")}</span>
          <span>{t("board.delta")}</span>
        </div>
        {dimension && (
          <div className="op-focus-metric">
            {metric(domainLabel(dimension, t), score(a, dimension), score(b, dimension), decimal)}
          </div>
        )}
        {metric(t("home.sortByScore"), score(a, ""), score(b, ""), decimal)}
        {metric(t("home.costPerTask"), positive(a.costPerTask), positive(b.costPerTask), amount, -1)}
        {metric(t("home.latencyP50") + " (ms)", positive(a.latencyP50), positive(b.latencyP50), integer, -1)}
        {metric(t("home.throughput") + " (Token/s)", positive(a.throughput), positive(b.throughput), integer)}
        {metric(t("board.tokens"), positive(a.avgTotalTokens), positive(b.avgTotalTokens), integer, -1)}
        <h3 className="op-title">{t(dimension ? "guide.other" : "home.domainScores")}</h3>
        {dimensions([a, b])
          .filter((id) => id !== dimension)
          .map((id) => metric(domainLabel(id, t), score(a, id), score(b, id), decimal))}
        <p className="op-note">{t("board.compareHelp")}</p>
      </div>
    </>
  );
}

export function BoardDialog({ board, plot, stack, close, back, pair, update, filters }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const focus = useRef<HTMLElement[]>([]);
  const scroll = useRef<number[]>([]);
  const panel = stack[stack.length - 1];
  const { rows } = plot;
  const { t } = board;
  const byId = (id: string) => rows.find((m) => String(m.p.modelId) === String(id));
  const model = panel.kind === "profile" ? byId(panel.id) : undefined;
  const left = panel.kind === "pair" ? byId(panel.ids[0]) : undefined;
  const right = panel.kind === "pair" ? byId(panel.ids[1]) : undefined;
  const first = rows[0];
  const peer =
    model === first ? (rows.find((m) => m.p.modelId === plot.value && m !== model) ?? rows[1]) : first;
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const previous = useRef(0);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (previous.current > stack.length) {
      dialog.scrollTop = scroll.current[stack.length] || 0;
      const saved = focus.current[stack.length];
      const target = saved?.isConnected ? saved : dialog.querySelector<HTMLElement>(".op-primary, h2");
      target?.focus({ preventScroll: true });
    } else if (previous.current < stack.length) {
      dialog.scrollTop = 0;
      dialog.querySelector("h2")?.focus({ preventScroll: true });
    }
    previous.current = stack.length;
  }, [stack.length]);
  const title = (item: Panel) =>
    t(
      item.kind === "plot"
        ? "board.chart"
        : item.kind === "profile"
          ? "home.panelDetail"
          : "guide.compareTitle",
    );
  function returnLayer() {
    if (stack.length > 1) back();
    else close();
  }
  return (
    <dialog
      ref={ref}
      className="op-dialog"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) returnLayer();
      }}
      onClickCapture={(e) => {
        scroll.current[stack.length] = e.currentTarget.scrollTop;
      }}
      onCancel={(e) => {
        e.preventDefault();
        returnLayer();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      onFocusCapture={(e) => {
        if (e.target instanceof HTMLElement) focus.current[stack.length] = e.target;
      }}
      aria-label={title(panel)}
    >
      <div className="op-sheet">
        <div className="op-line op-dialog-top">
          {stack.length > 1 && (
            <button className="op-back" onClick={returnLayer} aria-label={t("board.back")}>
              ‹ <span>{title(stack[stack.length - 2])}</span>
            </button>
          )}
          <h2 tabIndex={-1}>{title(panel)}</h2>
          <button className="op-round" aria-label={t("common.close")} onClick={close}>
            ×
          </button>
        </div>
        <div className="op-note op-context">{filters}</div>
        {stack[0].kind === "plot" && (
          <div hidden={panel.kind !== "plot"}>
            <Distribution {...plot} onExpand={undefined} />
          </div>
        )}
        {panel.kind === "profile" && model && (
          <Profile
            m={model}
            board={board}
            plot={plot}
            close={close}
            compare={peer ? () => (model === first ? pair(model, peer) : pair(peer, model)) : undefined}
          />
        )}
        {panel.kind === "pair" && left && right && (
          <Comparison {...{ left, right, rows, t, update, filters }} dimension={board.dimension} />
        )}
        {((panel.kind === "profile" && !model) || (panel.kind === "pair" && (!left || !right))) && (
          <p className="op-empty">{t("board.changed")}</p>
        )}
      </div>
    </dialog>
  );
}

function Profile({
  m,
  board,
  plot,
  close,
  compare,
}: {
  m: Row;
  board: BoardProps;
  plot: PlotProps;
  close: () => void;
  compare?: () => void;
}) {
  const { p } = m;
  const { t, dimension } = board;
  const { axis, rows } = plot;
  const x = positive(p[axis]);
  const rival =
    x == null
      ? null
      : rows
          .filter((r) => {
            const v = positive(r.p[axis]);
            return v != null && r.value >= m.value && v <= x && (r.value > m.value || v < x);
          })
          .sort((l, r) => l.p[axis]! - r.p[axis]!)[0];
  const cost = axis === "costPerTask";
  const checked = board.compareIds?.some((id) => String(id) === String(p.modelId));
  return (
    <>
      <div className="op-identity">
        <h2>
          <Brand point={p} />
        </h2>
        <span>
          {p.vendor} · {t(accessI18nKey(p.accessType))} · {t("board.rank")} {m.rank} / {plot.total}
        </span>
        <div>
          {[
            [domainLabel(dimension, t), numberText(m.value, 2)],
            [t("home.costPerTask"), amount(p.costPerTask)],
            [t("home.latencyP50") + " (ms)", numberText(positive(p.latencyP50), 0)],
          ].map(([label, value]) => (
            <span key={label}>
              {label}
              <b>{value}</b>
            </span>
          ))}
        </div>
      </div>
      {p.resultCreatedAt && Number.isFinite(Date.parse(p.resultCreatedAt)) && (
        <p className="op-note">
          {t("guide.created", { date: new Date(p.resultCreatedAt).toISOString().slice(0, 10) + " UTC" })}
        </p>
      )}
      <div className="op-reason">
        <div className="op-line">
          <h3>{t("board.boundary")}</h3>
          <div className="op-switch">
            <button aria-pressed={cost} onClick={() => plot.onAxis("costPerTask")}>
              {t("home.costShort")}
            </button>
            <button aria-pressed={!cost} onClick={() => plot.onAxis("latencyP50")}>
              {t("home.sortByLatency")}
            </button>
          </div>
        </div>
        <p>
          {!x || rows.filter((r) => positive(r.p[axis])).length < 2
            ? t("board.insufficient")
            : rival
              ? t("board.peer", {
                  name: rival.p.name,
                  score: numberText(rival.value, 2),
                  metric: cost ? t("home.costPerTask") : t("home.latencyP50"),
                  value: cost ? amount(rival.p.costPerTask) : numberText(rival.p.latencyP50, 0) + " ms",
                })
              : t("board.onLine")}
        </p>
      </div>
      <h3 className="op-title">{t("home.domainScores")}</h3>
      {dimensions(board.points).map((k) => (
        <div className="op-bar" key={k}>
          <span>{domainLabel(k, t)}</span>
          <i>
            {score(p, k) != null && <i style={{ width: Math.max(0, Math.min(100, score(p, k)!)) + "%" }} />}
          </i>
          <b>{numberText(score(p, k), 2)}</b>
        </div>
      ))}
      <div className="op-note">{t("board.detailNote")}</div>
      <div className="op-toolbar">
        {board.onSelect && (
          <button
            onClick={() => {
              close();
              board.onSelect?.(p);
            }}
          >
            {t("board.fullDetail")}
          </button>
        )}
        {board.onToggleCompare && (
          <button
            aria-pressed={checked}
            disabled={!checked && board.compareIds?.length === 4}
            onClick={() => board.onToggleCompare?.(p)}
          >
            {checked ? t("board.remove") : t("home.joinCompare")}
          </button>
        )}
        {compare && (
          <button className="op-primary" onClick={compare}>
            {t("board.compare")}
          </button>
        )}
      </div>
    </>
  );
}
