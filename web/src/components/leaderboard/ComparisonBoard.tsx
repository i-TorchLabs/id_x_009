"use client";

import { useEffect, useState } from "react";
import { graphqlClient } from "@/api/graphql";
import { useI18n } from "@/context/LocaleContext";
import type { DesignTokens } from "@/utils/tokens";

type Entry = {
  modelId: number;
  name: string;
  vendor: string;
  backend: string;
  score: number;
  costUsd: number | null;
  latencyMs: number | null;
  throughput: number | null;
  taskUid: string;
};
type Board = {
  key: string;
  snapshots: string[];
  scoringProtocol: string;
  sampleCount: number;
  models: Entry[];
};
const query = `{ comparisonBoards { key snapshots scoringProtocol sampleCount models {
  modelId name vendor backend score costUsd latencyMs throughput taskUid
} } }`;

export default function ComparisonBoard({ tokens }: { tokens: DesignTokens }) {
  const { t, locale } = useI18n();
  const [boards, setBoards] = useState<Board[]>([]);
  const [selected, select] = useState("");
  const [technical, setTechnical] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      try {
        const data = await graphqlClient.request<{ comparisonBoards: Board[] }>(
          { query },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setBoards(data.comparisonBoards);
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("failed");
      } finally {
        if (!controller.signal.aborted)
          timer = window.setTimeout(refresh, 60000);
      }
    }
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [attempt]);

  const board = boards.find((row) => row.key === selected) ?? boards[0];
  const models = board?.models ?? [];
  const priced = models.filter((row) => row.costUsd != null && row.costUsd > 0);
  const value = (row: Entry) => row.score / row.costUsd!;
  const winners = (rows: Entry[], metric: (row: Entry) => number) => {
    const best = Math.max(...rows.map(metric));
    return rows
      .filter((row) => metric(row) === best)
      .map((row) => row.name)
      .join(" · ");
  };
  const number = (n: number | null) =>
    n == null ? "—" : n.toLocaleString(locale, { maximumSignificantDigits: 5 });
  const box = {
    background: tokens.surface2,
    padding: "10px 14px",
    borderRadius: 8,
    minWidth: 0,
    overflowWrap: "anywhere" as const,
  };
  const distribution = new Map<string, number>();
  for (const row of models) {
    const label = technical
      ? row.vendor || t("comparison.unknownVendor")
      : row.score >= 90
        ? "≥90"
        : row.score >= 75
          ? "75–<90"
          : row.score >= 60
            ? "60–<75"
            : "<60";
    distribution.set(label, (distribution.get(label) ?? 0) + 1);
  }
  const groups = [...distribution].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const title = t("comparison.title");
  return (
    <section aria-label={title} style={{ marginBottom: 24, color: tokens.fg }}>
      <h2 style={{ fontSize: 20, fontWeight: 650, marginBottom: 10 }}>
        {title}
      </h2>
      {state === "loading" ? (
        <p role="status">{t("comparison.loading")}</p>
      ) : state === "failed" ? (
        <p role="alert">
          {t("common.loadingFailed")}{" "}
          <button
            type="button"
            onClick={() => {
              setState("loading");
              retry((n) => n + 1);
            }}
          >
            {t("comparison.retry")}
          </button>
        </p>
      ) : !board ? (
        <p>{t("comparison.empty")}</p>
      ) : (
        <>
          <label>
            {t("comparison.group")}{" "}
            <select
              value={board.key}
              onChange={(e) => select(e.target.value)}
              style={{
                maxWidth: "100%",
                color: tokens.fg,
                background: tokens.inputBg,
              }}
            >
              {boards.map((b, index) => (
                <option value={b.key} key={b.key}>
                  {index + 1}. {b.snapshots.join(" + ")} ·{" "}
                  {b.scoringProtocol === "legacy"
                    ? t("comparison.legacy")
                    : b.scoringProtocol}{" "}
                  · {t("comparison.samples", { n: b.sampleCount })}
                </option>
              ))}
            </select>
          </label>
          <p style={{ fontSize: 13, color: tokens.fg2, margin: "8px 0" }}>
            {t("comparison.scope", { n: models.length, p: priced.length })}
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(min(200px,100%),1fr))",
              gap: 8,
            }}
          >
            <div style={box}>
              {t("comparison.score")}
              <br />
              <strong>{winners(models, (row) => row.score) || "—"}</strong>
              <div>
                {models.length > 0 &&
                  number(Math.max(...models.map((row) => row.score)))}
              </div>
            </div>
            <div style={box}>
              {t("comparison.value")}
              <br />
              <strong>
                {winners(priced, value) || t("comparison.noCost")}
              </strong>
              <div>
                {priced.length > 0 &&
                  t("comparison.perUsd", {
                    n: number(Math.max(...priced.map(value))),
                  })}
              </div>
            </div>
          </div>
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: "pointer" }}>
              {t("comparison.distribution")}
            </summary>
            <label>
              {t("comparison.view")}{" "}
              <select
                value={technical ? "technical" : "user"}
                onChange={(e) => setTechnical(e.target.value === "technical")}
                style={{ background: tokens.inputBg, color: tokens.fg }}
              >
                <option value="user">{t("comparison.user")}</option>
                <option value="technical">{t("comparison.technical")}</option>
              </select>
            </label>
            <figure style={{ margin: "12px 0" }}>
              <figcaption>
                {t(technical ? "comparison.vendors" : "comparison.bands")}
              </figcaption>
              {groups.map(([group, count]) => (
                <div
                  key={group}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(80px,1fr) 2fr 3ch",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13,
                  }}
                >
                  <span>{group}</span>
                  <span
                    aria-hidden="true"
                    style={{
                      height: 6,
                      background: tokens.surface2,
                      borderRadius: 3,
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        height: "100%",
                        width: (100 * count) / models.length + "%",
                        background: tokens.accent,
                        borderRadius: 3,
                      }}
                    />
                  </span>
                  <span>{count}</span>
                </div>
              ))}
            </figure>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", textAlign: "left", fontSize: 13 }}>
                <thead>
                  <tr>
                    {(technical
                      ? ["model", "backend", "latency", "throughput"]
                      : ["model", "rating", "cost", "efficiency"]
                    ).map((key) => (
                      <th scope="col" key={key}>
                        {t("comparison." + key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...models]
                    .sort(
                      (a, b) =>
                        b.score - a.score || a.name.localeCompare(b.name),
                    )
                    .map((row) => (
                      <tr key={row.modelId}>
                        <th
                          scope="row"
                          style={{ paddingBlock: 6, fontWeight: 500 }}
                        >
                          {row.name}
                        </th>
                        {technical ? (
                          <>
                            <td>
                              {[row.vendor, row.backend]
                                .filter(Boolean)
                                .join(" · ")}
                            </td>
                            <td>{number(row.latencyMs)}</td>
                            <td>{number(row.throughput)}</td>
                          </>
                        ) : (
                          <>
                            <td>{number(row.score)}</td>
                            <td>
                              {row.costUsd != null && row.costUsd > 0
                                ? number(row.costUsd)
                                : "—"}
                            </td>
                            <td>
                              {row.costUsd != null && row.costUsd > 0
                                ? number(value(row))
                                : "—"}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
