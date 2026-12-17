"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/context/LocaleContext";
import "./filterSplit.css";

type Page = "leaderboard" | "datasets";
const initial = { width: 240, closed: false };
const phoneDefault = 330;
const minWidth = 176;
const maxWidth = 460;
const gripWidth = 16;

function restore(key: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    const width = saved?.width ?? Number(localStorage.getItem("id009-tag-sidebar-width"));
    return {
      width: Number.isFinite(width) && width >= minWidth ? Math.min(width, maxWidth) : initial.width,
      closed: saved?.closed === true,
    };
  } catch {
    return initial;
  }
}

export function useFilterPanel(page: Page, count: number) {
  const id = useId();
  const key = "id009-filters-" + page;
  const [settings, setSettings] = useState(initial);
  const [mobile, setMobile] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setSettings(restore(key));
    const media = window.matchMedia("(max-width: 699px)");
    function sync() {
      setMobile(media.matches);
      setDrawer(false);
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [key]);

  function save(next: typeof initial) {
    setSettings(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Private browsing. */ }
  }
  const visible = mobile ? drawer : !settings.closed;
  function show(open: boolean) {
    if (mobile) setDrawer(open);
    else save({ ...settings, closed: !open });
    if (!open) trigger.current?.focus({ preventScroll: true });
  }
  return {
    id, page, count, trigger, mobile, visible, show,
    width: settings.width, resize: (width: number) => save({ ...settings, width }),
  };
}

type Panel = ReturnType<typeof useFilterPanel>;

function PanelIcon({ close = false }: { close?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2.5" y="4" width="19" height="16" rx="3" />
      <path d="M9 4v16" />
      <path d={close ? "m16.5 9-3 3 3 3" : "m14 9 3 3-3 3"} />
    </svg>
  );
}

export function FilterToggle({ panel }: { panel: Panel }) {
  const { t } = useI18n();
  const label = t(panel.visible ? "home.collapseFilter" : "home.expandFilter");
  return (
    <button ref={panel.trigger} type="button" className="op-panel-toggle" title={label}
      aria-label={label} aria-expanded={panel.visible} aria-controls={panel.id}
      aria-haspopup={panel.mobile ? "dialog" : undefined}
      onClick={() => panel.show(!panel.visible)}>
      <PanelIcon close={panel.visible} />
      <span>{t("home.panelFilters")}</span>
      {!!panel.count && <b aria-hidden>{panel.count}</b>}
    </button>
  );
}

function Divider({ width, min, max, defaultWidth, controls, onPreview, onResize }: {
  width: number; min: number; max: number; defaultWidth: number; controls: string;
  onPreview: (next: number | null) => void; onResize: (next: number) => void;
}) {
  const { t } = useI18n();
  const drag = useRef<{ x: number; width: number; pointer: number } | null>(null);
  const label = t("home.resizeFilter");
  const clamp = (w: number) => Math.max(min, Math.min(max, Math.round(w)));
  return (
    <div className="op-divider" role="separator" tabIndex={0} aria-orientation="vertical"
      aria-controls={controls} aria-label={label} title={t("home.resizeHelp")}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
      aria-valuetext={width + " px"}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, width, pointer: e.pointerId };
      }}
      onPointerMove={e => {
        const start = drag.current;
        if (start?.pointer === e.pointerId) onPreview(clamp(start.width + e.clientX - start.x));
      }}
      onPointerUp={e => {
        const start = drag.current;
        if (start?.pointer !== e.pointerId) return;
        const next = clamp(start.width + e.clientX - start.x);
        if (next !== start.width) onResize(next);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
        onPreview(null);
      }}
      onDoubleClick={() => onResize(clamp(defaultWidth))}
      onKeyDown={e => {
        const step = e.shiftKey ? 32 : 8;
        const shortcuts: Record<string, number> = {
          ArrowLeft: width - step, ArrowRight: width + step, Home: min, End: max, Enter: defaultWidth,
        };
        if (Object.hasOwn(shortcuts, e.key)) {
          e.preventDefault();
          onResize(clamp(shortcuts[e.key]));
        }
      }}
    />
  );
}

export function FilterSplit({ panel, sidebar, reset, children }: {
  panel: Panel; sidebar: ReactNode; reset: () => void; children: ReactNode;
}) {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [space, setSpace] = useState(0);
  const [phoneWidth, setPhoneWidth] = useState(phoneDefault);
  // Keep pointer moves local. Only persist the final width after the drag.
  const [preview, setPreview] = useState<number | null>(null);
  const { id, mobile, visible, page } = panel;
  const title = t(page === "datasets" ? "home.panelTags" : "home.panelFilters");
  const close = () => panel.show(false);

  useEffect(() => {
    const node = root.current!;
    const update = () => setSpace(mobile ? window.innerWidth : node.clientWidth);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    update();
    return () => observer.disconnect();
  }, [mobile]);

  useEffect(() => {
    setPreview(null);
    const el = dialog.current;
    if (!el) return;
    if (visible && !el.open) el.showModal();
    if (!visible && el.open) el.close();
  }, [mobile, visible]);

  const min = mobile ? 208 : minWidth;
  const max = !space ? maxWidth : Math.max(min, mobile
    ? Math.min(420, space - 36)
    : Math.min(maxWidth, space - gripWidth - 430));
  const width = Math.max(min, Math.min(preview ?? (mobile ? phoneWidth : panel.width), max));
  const divider = (
    <Divider width={width} min={min} max={max} controls={id}
      defaultWidth={mobile ? phoneDefault : initial.width} onPreview={setPreview}
      onResize={mobile ? setPhoneWidth : panel.resize} />
  );
  const content = (
    <div className="op-panel-inner">
      <header>
        <h2>{title}</h2>
        <button type="button" className="op-panel-reset" disabled={!panel.count} onClick={reset}
          title={t(page === "datasets" ? "home.dsTag.reset" : "board.reset")}>
          {t("home.dsTag.resetShort")}
        </button>
        <button type="button" className="op-panel-close" aria-label={t("home.collapseFilter")}
          title={t("home.collapseFilter")} onClick={close}><PanelIcon close /></button>
      </header>
      {sidebar}
    </div>
  );
  return (
    <div ref={root} className="op-split" data-page={page}>
      {mobile ? (
        <dialog ref={dialog} id={id} aria-label={title} className="op-panel-drawer" style={{ width }}
          onCancel={e => { e.preventDefault(); close(); }}
          onClick={e => { if (e.target === e.currentTarget) close(); }}>
          {content}
          {divider}
        </dialog>
      ) : (
        <>
          <aside hidden={!visible} id={id} className="op-panel-side" aria-label={title} style={{ width }}>
            {content}
          </aside>
          {visible && divider}
        </>
      )}
      <div className="op-panel-main">{children}</div>
    </div>
  );
}
