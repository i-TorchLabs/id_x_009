"use client";

import { useId, useState, type Dispatch, type SetStateAction } from "react";
import { useI18n } from "@/context/LocaleContext";
import {
  DATASET_TAG_DIMS, DATASET_TAG_DIM_I18N, DATASET_TAG_OPTIONS,
  emptyDatasetTagSelection, toggleTagInDim, type DatasetTagDim, type DatasetTagIds,
} from "@/utils/datasetTaxonomy";
import "./datasetTags.css";

type Selection = {
  selected: DatasetTagIds;
  onChange: Dispatch<SetStateAction<DatasetTagIds>>;
};

const paths = {
  llm: "M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-6 4V5a1 1 0 0 1 1-1ZM7 9h10M7 13h6",
  multimodal: "M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M16 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0",
  science: "M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
  agent: "M7 7h10q3 0 3 3v7q0 3-3 3H7q-3 0-3-3v-7q0-3 3-3ZM12 7V3m-1 0h2M9 12v3m6-3v3M2 12v3m20-3v3",
  physics_ai: "M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5m-9 5v10",
  chevron: "m6 9 6 6 6-6",
  check: "m5 12 4.6 4.6L19 7",
  close: "m6 6 12 12M18 6 6 18",
};

function Icon({ name, size = 16 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={name === "check" ? 2.6 : 1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  );
}

function chosen(selected: DatasetTagIds) {
  return DATASET_TAG_DIMS.flatMap(dim =>
    DATASET_TAG_OPTIONS[dim].filter(o => selected[dim].includes(o.id)).map(o => ({ ...o, dim })),
  );
}

function TagGroup({ selected, onChange, dim }: Selection & { dim: DatasetTagDim }) {
  const { t } = useI18n();
  const [expanded, expand] = useState(true);
  const id = useId();
  const label = t(DATASET_TAG_DIM_I18N[dim]);
  const count = selected[dim].length;
  return (
    <section className="ds-group">
      <div className="ds-line">
        <button type="button" className="ds-disclose" aria-expanded={expanded}
          aria-controls={id} onClick={() => expand(!expanded)}>
          <Icon name="chevron" size={13} />
          {label}
          {count > 0 && <span className="ds-count">{count}</span>}
        </button>
        {count > 0 && (
          <button type="button" className="ds-clear" aria-label={t("home.dsTag.clearGroup", { name: label })}
            onClick={() => onChange(prev => ({ ...prev, [dim]: [] }))}>
            {t("home.dsTag.clear")}
          </button>
        )}
      </div>
      <div id={id} className="ds-options" hidden={!expanded} data-dim={dim} role="group" aria-label={label}>
        {DATASET_TAG_OPTIONS[dim].map(option => {
          const active = selected[dim].includes(option.id);
          return (
            <button key={option.id} type="button" aria-pressed={active}
              onClick={() => onChange(prev => toggleTagInDim(prev, dim, option.id))}>
              {dim === "target" && <Icon name={option.id as keyof typeof paths} />}
              <span>{t(option.i18nKey)}</span>
              {active && <Icon name="check" size={14} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DatasetTagPicker({ selected, onChange }: Selection) {
  const { t } = useI18n();
  return (
    <div className="ds-tags">
      <div className="ds-top"><p>{t("home.dsTag.rule")}</p></div>
      <div className="ds-scroll">
        <SelectedDatasetTags selected={selected} onChange={onChange} />
        {DATASET_TAG_DIMS.map(dim => <TagGroup key={dim} dim={dim} selected={selected} onChange={onChange} />)}
      </div>
    </div>
  );
}

export function DatasetHeader() {
  const { t } = useI18n();
  return (
    <div className="ds-header">
      <h1>{t("home.tabDatasets")}</h1>
      <p>{t("home.datasetsCaption")}</p>
    </div>
  );
}

function SelectedDatasetTags({ selected, onChange }: Selection) {
  const { t } = useI18n();
  const items = chosen(selected);
  if (!items.length) return null;
  return (
    <div className="ds-applied" role="group" aria-label={t("home.dsTag.applied")}>
      {items.map(({ id, dim, i18nKey }) => (
        <button type="button" key={dim + id} aria-label={t("guide.remove", { name: t(i18nKey) })}
          onClick={() => onChange(prev => toggleTagInDim(prev, dim, id))}>
          {t(i18nKey)} <Icon name="close" size={13} />
        </button>
      ))}
    </div>
  );
}

export function DatasetEmpty({ filtered, query, clearQuery }: {
  filtered: boolean; query: string; clearQuery: () => void;
}) {
  const { t } = useI18n();
  const searching = !!query.trim();
  return (
    <div role="status" className="ds-empty">
      <strong>{t(filtered || searching ? "home.dsTag.empty" : "home.noDatasets")}</strong>
      {searching && <button type="button" onClick={clearQuery}>{t("board.clearSearch")}</button>}
    </div>
  );
}
