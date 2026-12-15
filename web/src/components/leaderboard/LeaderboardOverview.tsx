"use client";

import { useMemo, useState } from "react";
import { VendorLegendDot } from "./GraphVendorMark";
import { accessI18nKey } from "@/utils/domainLabels";
import {
  amount,
  boardData,
  dimensions,
  domainLabel,
  downloadRows,
  numberText,
  positive,
  score,
  type Axis,
  type BoardProps,
  type Row,
} from "./boardData";
import { Distribution, type PlotProps } from "./Distribution";
import { BoardDialog, Brand, type Panel } from "./BoardDialog";
import LeaderboardPanel from "./LeaderboardPanel";
import { BoardControls } from "./BoardControls";
import type { Limits } from "./boardData";
import "./overview.css";
import "./decision.css";

function Ribbon() {
  return (
    <svg className="op-wave" viewBox="0 0 500 180" preserveAspectRatio="none" aria-hidden>
      {Array.from({ length: 30 }, (_, i) => (
        <path
          key={i}
          d={`M0 ${155 + 2 * i} C180 ${145 - i * 5} 110 ${-87 + 9 * i} 273 ${60 + 4 * i} S428 ${130 - 4 * i} 515 ${-22 + 5 * i}`}
        />
      ))}
    </svg>
  );
}

export default function LeaderboardOverview(props: BoardProps) {
  const {
    points,
    dimension,
    onDimension,
    t,
    loading,
    query,
    onQueryChange,
    compareIds = [],
    sort,
    onSortChange,
  } = props;
  const [tech, setTech] = useState(false);
  const [axis, setAxis] = useState<Axis>("costPerTask");
  const [active, setActive] = useState<string>();
  const [pane, setPane] = useState("list");
  const [full, setFull] = useState(false);
  const [stack, setStack] = useState<Panel[]>([]);
  const [limits, setLimits] = useState<Limits>({});
  const { scope, rows, best, value, list, total, missing } = boardData(props, limits);
  const searching = !!query?.trim();
  const count = searching
    ? t("guide.searchCount", { n: rows.length, all: total })
    : t("board.count", { n: rows.length });
  const priority = sort === "cost" || sort === "latency" ? sort : null;
  const target = priority === "cost" ? "costPerTask" : "latencyP50";
  const pickByPriority =
    priority && list.length > 1 && positive(list[0].p[target]) && positive(list[1].p[target])
      ? list[0]
      : undefined;
  const other = priority ? pickByPriority : value;
  const tiePick = pickByPriority && list[1]?.p[target] === pickByPriority.p[target];
  const techMetric = priority ? priority === "latency" : tech;
  function sortBy(key: NonNullable<BoardProps["sort"]>) {
    onSortChange?.(key);
    if (key === "latency" || key === "cost" || key === "value") {
      setTech(key === "latency");
      setAxis(key === "latency" ? "latencyP50" : "costPerTask");
    }
    setPane("list");
  }
  const fields = useMemo(() => dimensions(points), [points]);
  const leaders = fields.map((id) => {
    const valid = scope
      .flatMap((p) => {
        const v = score(p, id);
        return v == null ? [] : [{ p, v }];
      })
      .sort((a, b) => b.v - a.v);
    return { id, top: valid[0], tie: valid.length > 1 && valid[0].v === valid[1].v };
  });
  const single = rows.length === 1;
  const merged = other === best && !!best;
  const tied = !!best && rows[1]?.value === best.value;
  const second = other && !merged ? other : rows[1];
  const pickLabel = priority
    ? (tiePick ? t("guide.tied") + " · " : "") + t("guide." + priority + "Pick")
    : t("board.value", { rank: value?.p.valueRank ?? 0 });
  const domain = domainLabel(dimension, t);
  const delta = best && second ? second.value - best.value : 0;
  const c1 = best && positive(best.p.costPerTask),
    c2 = second && positive(second.p.costPerTask);
  const l1 = best && positive(best.p.latencyP50),
    l2 = second && positive(second.p.latencyP50);
  const change = techMetric ? (l1 && l2 ? l2 - l1 : null) : c1 && c2 ? c2 - c1 : null;
  const baseMetric = techMetric ? l1 : c1;
  const saving = change != null && change < 0 && baseMetric ? (-100 * change) / baseMetric : 0;
  const conditions = [
    limits.min != null && t("guide.minLabel", { n: limits.min }),
    limits.budget != null && t("guide.costLabel", { n: limits.budget }),
    props.vendorFilter,
    props.accessFilter && t(accessI18nKey(props.accessFilter)),
    props.frontierFilter &&
      t("board.globalFront") +
        " · " +
        t(props.frontierFilter === "yes" ? "home.filterFrontierYes" : "home.filterFrontierNo"),
  ].filter(Boolean);
  const filters = [domain, ...conditions.filter(Boolean), count].join(" · ");
  function reset() {
    setLimits({});
    onDimension("");
    props.onVendorFilterChange?.("");
    props.onAccessFilterChange?.("");
    props.onFrontierFilterChange?.("");
    onQueryChange?.("");
    onSortChange?.("score");
    setPane("list");
  }
  function changeDomain(id: string) {
    onDimension(id);
    onSortChange?.("score");
    setPane("list");
  }
  function push(panel: Panel) {
    setStack((s) => [...s, panel]);
  }
  function show(m: Row) {
    push({ kind: "profile", id: m.p.modelId });
  }
  function pair(l: Row, r: Row) {
    push({ kind: "pair", ids: [l.p.modelId, r.p.modelId] });
  }
  const plot: PlotProps = {
    rows,
    axis,
    onAxis: setAxis,
    onExpand: () => push({ kind: "plot" }),
    active,
    onActive: setActive,
    onSelect: show,
    best: single || tied ? undefined : best?.p.modelId,
    value: other?.p.modelId,
    valueLabel: priority ? t("guide." + priority + "Pick") : undefined,
    domain,
    filters,
    total,
    t,
  };
  function pick(m: Row, title: string, kind: string) {
    return (
      <button key={m.p.modelId} data-kind={kind} className="op-pick" onClick={() => show(m)}>
        <span>
          {title} <i>↗</i>
        </span>
        <b>
          <Brand point={m.p} />
        </b>
        <small>
          {numberText(m.value, 2)}　·　
          {techMetric
            ? positive(m.p.latencyP50)
              ? numberText(m.p.latencyP50, 0) + " ms"
              : "—"
            : amount(m.p.costPerTask)}
        </small>
      </button>
    );
  }
  const currentLabel =
    sort === "value"
      ? t("board.globalValue")
      : sort === "cost"
        ? t("home.costShort")
        : sort === "latency"
          ? t("home.sortByLatency")
          : domain;
  const label = t("board.score");
  return (
    <div className="op-board" data-narrow-view={pane}>
      {props.loadFailed && (
        <p className="op-notice" role="alert">
          {t("board.failed")}
        </p>
      )}
      {(dimension || !!conditions.length) && (
        <div className="op-line op-filters">
          <b>{filters}</b>
          <button onClick={reset}>{t("board.reset")} ×</button>
        </div>
      )}
      {best && (
        <section className="op-hero">
          <Ribbon />
          <div className="op-heading">
            <small>OPENPROBE　/　LEADERBOARD</small>
            <h1>{dimension ? domain : t("home.heroTitle")}</h1>
            <span>
              {dimension ? t("board.domain") : t("home.sortByScore")}　·　
              {count}
            </span>
          </div>
          <div className="op-picks">
            {pick(
              best,
              single
                ? searching
                  ? t("guide.rankTag", { n: best.rank })
                  : t("board.only")
                : tied
                  ? t("board.tie")
                  : merged
                    ? priority
                      ? t("guide." + priority + "Both")
                      : t("board.both")
                    : t("board.high"),
              single ? "" : "best",
            )}
            {second &&
              pick(
                second,
                second === other ? pickLabel : tied ? t("board.tie") : t("board.second"),
                second === other ? "value" : "",
              )}
          </div>
          <div className="op-brief">
            {second ? (
              <div className="op-delta">
                <span>{t("board.versus")}</span>
                <strong>
                  {t("board.score")} {delta > 0 ? "+" : ""}
                  {numberText(delta, 2)}
                </strong>
                {change != null && (
                  <strong>
                    {t(techMetric ? "home.sortByLatency" : "home.costPerTask")}{" "}
                    {change > 0 ? "+" : change < 0 ? "−" : ""}
                    {!change
                      ? "0"
                      : techMetric
                        ? numberText(Math.abs(change), 0) + " ms"
                        : amount(Math.abs(change))}
                  </strong>
                )}
                {saving >= 0.05 && (
                  <em className="op-saving">
                    {t(techMetric ? "guide.latencySave" : "guide.costSave", {
                      p: saving > 99.95 ? ">99.9" : saving.toFixed(1),
                    })}
                  </em>
                )}
              </div>
            ) : (
              <span>{t(searching ? "guide.noCompare" : "board.soloNote")}</span>
            )}
            {second && <button onClick={() => pair(best, second)}>⇄　{t("board.quick")}</button>}
          </div>
        </section>
      )}
      {points.length > 0 && (
        <BoardControls
          board={props}
          limits={limits}
          apply={(v) => {
            setLimits(v);
            setPane("list");
          }}
          sortBy={sortBy}
        >
          <div className="op-actions op-search">
            <input
              type="search"
              aria-label={t("home.leaderboardSearchPlaceholder")}
              placeholder={t("board.search")}
              value={query || ""}
              onChange={(e) => {
                onQueryChange?.(e.target.value);
                setPane("list");
              }}
            />
            {props.showExport !== false && (
              <button
                className="op-export"
                title={t("home.exportCsv")}
                aria-label={t("home.exportCsv")}
                disabled={!list.length}
                onClick={() => downloadRows(list, props, filters)}
              >
                <svg viewBox="0 0 24 24" width="17" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
                </svg>
              </button>
            )}
          </div>
        </BoardControls>
      )}
      {!best ? (
        <div className="op-ranking">
          <div className="op-empty" role="status">
            {loading
              ? t("home.loading")
              : props.loadFailed
                ? t("common.loadingFailed")
                : !points.length
                  ? t("home.emptyLeaderboard")
                  : searching
                    ? t("guide.emptySearch")
                    : t("board.noMatches")}
            {!!points.length && (
              <button className="op-round" onClick={searching ? () => onQueryChange?.("") : reset}>
                {t(searching ? "board.clearSearch" : "board.reset")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {!single && !dimension && !value && !priority && <p className="op-note">{t("board.unranked")}</p>}
          {missing > 0 && <p className="op-note">{t("board.missing", { n: missing })}</p>}
          {searching && (
            <p className="op-note op-hits">
              {count} · {t("guide.retained")}
            </p>
          )}
          <div className="op-tabs">
            {["list", "chart", "leaders"].map((key) => (
              <button key={key} aria-pressed={pane === key} onClick={() => setPane(key)}>
                {t("board." + key)}
              </button>
            ))}
          </div>
          <div className="op-columns">
            <section className="op-ranking">
              <div className="op-line op-head">
                <h2>
                  {t("board.list")} <small>{list.length}</small>
                </h2>
                <div className="op-switch">
                  {[false, true].map((flag) => (
                    <button
                      key={String(flag)}
                      aria-pressed={tech === flag}
                      onClick={() => {
                        if ((flag && sort === "cost") || (!flag && sort === "latency"))
                          onSortChange?.("score");
                        setTech(flag);
                        setAxis(flag ? "latencyP50" : "costPerTask");
                      }}
                    >
                      {t(flag ? "board.technical" : "board.user")}
                    </button>
                  ))}
                </div>
                <span className="op-sort-label" aria-live="polite">
                  {t("guide.sortedBy", { v: currentLabel, dir: sort === "score" ? " ↓" : " ↑" })}
                </span>
              </div>
              {list.length ? (
                <table>
                  <thead>
                    <tr>
                      <th className="op-rank-name" title={t("guide.legend")}>
                        <span>{t("guide.legend")}</span>
                      </th>
                      <th>{t("home.colName")}</th>
                      <th>
                        <button onClick={() => onSortChange?.("score")}>
                          {label}
                          {sort === "score" ? " ↓" : ""}
                        </button>
                      </th>
                      {!tech && (
                        <th>
                          <button onClick={() => sortBy("cost")}>
                            {t("home.costShort")}
                            {sort === "cost" ? " ↑" : ""}
                          </button>
                          <small>USD</small>
                        </th>
                      )}
                      <th className={tech ? "" : "op-more"}>
                        <button onClick={() => sortBy("latency")}>
                          {t("home.sortByLatency")}
                          {sort === "latency" ? " ↑" : ""}
                        </button>
                        <small>P50 ms</small>
                      </th>
                      {tech && (
                        <th className="op-more">
                          {t("home.throughput")}
                          <small>Token/s</small>
                        </th>
                      )}
                      {props.onToggleCompare && <th>{t("board.add")}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((m) => {
                      const { p } = m;
                      const checked = compareIds.some((id) => String(id) === String(p.modelId));
                      const kind = single
                        ? ""
                        : m.value === best?.value
                          ? "best"
                          : m === other
                            ? "value"
                            : "";
                      return (
                        <tr
                          key={p.modelId}
                          data-kind={kind}
                          data-active={active === p.modelId}
                          onMouseEnter={() => setActive(p.modelId)}
                          onMouseLeave={() => setActive(undefined)}
                          onFocus={() => setActive(p.modelId)}
                          onBlur={() => setActive(undefined)}
                        >
                          <td>
                            <span
                              className="op-place"
                              data-rank={m.rank}
                              aria-label={t("guide.rankTag", { n: m.rank })}
                            >
                              {m.rank}
                            </span>
                          </td>
                          <td>
                            <button className="op-model" title={p.name} onClick={() => show(m)}>
                              <VendorLegendDot vendor={p.vendor} nameHint={p.name} size={22} />
                              <span>
                                <b>{p.name}</b>
                                <small>
                                  {p.vendor} · {t(accessI18nKey(p.accessType))}
                                  {sort === "value" && " · #" + (positive(p.valueRank) || "—")}
                                </small>
                              </span>
                            </button>
                          </td>
                          <td>
                            <div className="op-score">
                              <i>
                                <i style={{ width: Math.min(100, Math.max(0, m.value)) + "%" }} />
                              </i>
                              {numberText(m.value, 2)}
                            </div>
                          </td>
                          {!tech && <td>{amount(p.costPerTask)}</td>}
                          <td className={tech ? "" : "op-more"}>{numberText(positive(p.latencyP50), 0)}</td>
                          {tech && <td className="op-more">{numberText(positive(p.throughput), 0)}</td>}
                          {props.onToggleCompare && (
                            <td>
                              <button
                                className="op-add"
                                aria-pressed={checked}
                                disabled={!checked && compareIds.length >= 4}
                                aria-label={t(checked ? "board.remove" : "home.joinCompare") + " " + p.name}
                                onClick={() => props.onToggleCompare?.(p)}
                              >
                                {checked ? "✓" : "+"}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="op-empty">
                  {t("board.noMatches")}
                  <button className="op-round" onClick={() => onQueryChange?.("")}>
                    {t("board.clearSearch")}
                  </button>
                </div>
              )}
              <div className="op-note">
                {t("board.sorted", { key: currentLabel })} {t("board.scopeHelp")}{" "}
                {!single && (dimension ? t("board.domainNote") : value && t("board.source"))}
              </div>
            </section>
            <aside className="op-side">
              <Distribution {...plot} />
              <section className="op-leaders op-box">
                <div className="op-line">
                  <h3>{t("board.leaders")}</h3>
                  <small>{t("board.within")}</small>
                </div>
                {leaders.map(({ id, top, tie }) => (
                  <button
                    key={id}
                    aria-pressed={dimension === id}
                    disabled={!top}
                    onClick={() => changeDomain(id)}
                  >
                    <span>{domainLabel(id, t)}</span>
                    {top ? (
                      <>
                        <b title={top.p.name}>{tie ? t("board.tie") : <Brand point={top.p} />}</b>
                        <strong>{numberText(top.v, 2)}</strong>
                      </>
                    ) : (
                      <>
                        <b>—</b>
                        <strong>—</strong>
                      </>
                    )}
                    <span>›</span>
                  </button>
                ))}
                {!fields.length && <p className="op-note">{t("board.noDomain")}</p>}
              </section>
            </aside>
          </div>
        </>
      )}
      {props.onOpenCompare && !!compareIds.length && (
        <div className="op-selection">
          <span>{t("home.compareList", { n: compareIds.length })}</span>
          <button onClick={props.onOpenCompare}>{t("home.viewCompare")} ›</button>
        </div>
      )}
      {!!points.length && (
        <details className="op-full" open={full} onToggle={(e) => setFull(e.currentTarget.open)}>
          <summary>{t("board.full")}</summary>
          {full && (
            <LeaderboardPanel
              {...props}
              points={points.filter(
                (p) => (limits.budget == null && limits.min == null) || scope.includes(p),
              )}
            />
          )}
        </details>
      )}
      {stack.length > 0 && (
        <BoardDialog
          {...{ stack, plot, pair, filters }}
          board={props}
          close={() => setStack([])}
          back={() => setStack((s) => s.slice(0, -1))}
          update={(panel) => setStack((s) => [...s.slice(0, -1), panel])}
        />
      )}
    </div>
  );
}
