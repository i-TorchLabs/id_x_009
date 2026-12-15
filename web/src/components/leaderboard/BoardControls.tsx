import { useState } from "react";
import type { BoardProps, Limits } from "./boardData";
import type { ReactNode } from "react";

export function BoardControls({
  board,
  limits,
  apply,
  children,
  sortBy,
}: {
  board: BoardProps;
  limits: Limits;
  apply: (limits: Limits) => void;
  children: ReactNode;
  sortBy: (key: NonNullable<BoardProps["sort"]>) => void;
}) {
  const [open, setOpen] = useState<"limits" | "guide" | null>(null);
  const { sort, t } = board;
  const limited = limits.budget != null || limits.min != null;
  return (
    <>
      <div className="op-tools">
        <div className="op-intent" role="group" aria-label={t("guide.switcher")}>
          {(["score", "value", "cost", "latency"] as const).map((k, i) => (
            <button type="button" key={k} aria-pressed={sort === k} data-sort={k} onClick={() => sortBy(k)}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path
                  d={
                    [
                      "M4 19v-5m7 5V8m7 11V3",
                      "M4 17l5-6 4 3 7-10m0 0h-6m6 0v6M4 21h16",
                      "M12 2v20M17 7H9a2.5 2.5 0 0 0 0 5h6a2.5 2.5 0 0 1 0 5H6",
                      "M13 2 4 14h7l-1 8 10-13h-8z",
                    ][i]
                  }
                />
              </svg>
              <span className="op-wide-label">{t(k === "value" ? "board.globalValue" : "guide." + k)}</span>
              <span className="op-short-label">
                {t(
                  k === "value"
                    ? "home.sortByValue"
                    : k === "score"
                      ? "board.score"
                      : k === "cost"
                        ? "home.costShort"
                        : "home.sortByLatency",
                )}
              </span>
            </button>
          ))}
        </div>
        <button
          className="op-limit"
          data-set={limited}
          aria-expanded={open === "limits"}
          onClick={() => setOpen(open === "limits" ? null : "limits")}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M3 7h3m6 0h9M3 17h9m6 0h3" />
            <circle cx="9" cy="7" r="3" />
            <circle cx="15" cy="17" r="3" />
          </svg>
          {t(limited ? "guide.limitsOn" : "guide.limits")}
        </button>
        <button
          className="op-guide"
          aria-expanded={open === "guide"}
          title={t("guide.guide")}
          aria-label={t("guide.guide")}
          onClick={() => setOpen(open === "guide" ? null : "guide")}
        >
          ⓘ <span>{t("guide.guide")}</span>
        </button>
        {children}
      </div>
      {open === "limits" && (
        <form
          className="op-limits"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const read = (key: string) => (data.get(key) ? Number(data.get(key)) : undefined);
            apply({ budget: read("budget"), min: read("min") });
            setOpen(null);
          }}
        >
          {(["budget", "min"] as const).map((k) => (
            <label key={k}>
              {t(k === "min" ? "guide.minimum" : "guide.budget")}
              <input
                name={k}
                type="number"
                inputMode="decimal"
                min="0"
                max={k === "min" ? 100 : undefined}
                step="any"
                placeholder={t("guide.any")}
                defaultValue={limits[k]}
              />
            </label>
          ))}
          <button
            className="op-round"
            type="button"
            onClick={() => {
              apply({});
              setOpen(null);
            }}
          >
            {t("guide.clear")}
          </button>
          <button className="op-round" type="submit">
            {t("guide.apply")}
          </button>
          <small>{t("guide.limitsHint")}</small>
        </form>
      )}
      {open === "guide" && (
        <div className="op-method">
          {["rankHelp", "reason", "dataHint"].map((k, i) => (
            <div key={k}>
              <b>{t("guide.method" + (i + 1))}</b>
              <p>
                <span className="op-wide-label">{t(k === "value" ? "board.globalValue" : "guide." + k)}</span>
                <span className="op-short-label">
                  {t(
                    k === "value"
                      ? "home.sortByValue"
                      : k === "score"
                        ? "board.score"
                        : k === "cost"
                          ? "home.costShort"
                          : "home.sortByLatency",
                  )}
                </span>{" "}
                {i === 1 ? t("board.boundaryHelp") : i === 2 ? t("guide.explain") : ""}
              </p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
