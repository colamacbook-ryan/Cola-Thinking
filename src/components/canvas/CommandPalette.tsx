"use client";

/**
 * Bảng lệnh (Ctrl/⌘+K) kiểu Linear/Raycast: gõ để thêm node theo loại,
 * nhảy tới node, chèn mẫu, chạy lệnh. Mũi tên lên/xuống + Enter.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { normalizeSearch } from "@/lib/node-types";
import { cx } from "@/components/ui";

export interface PaletteItem {
  id: string;
  group: string;
  icon: string;
  label: string;
  hint?: string;
  shortcut?: string;
  /** Chuỗi tìm kiếm thêm. */
  keywords?: string;
  run: () => void;
}

export default function CommandPalette({
  items,
  initialQuery = "",
  placeholder = "Gõ lệnh, loại node, tên node…",
  onClose,
}: {
  items: PaletteItem[];
  initialQuery?: string;
  placeholder?: string;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query.trim());
    if (!q) return items;
    const words = q.split(/\s+/);
    return items
      .map((it) => {
        const hay = normalizeSearch(`${it.label} ${it.group} ${it.keywords ?? ""} ${it.hint ?? ""}`);
        if (!words.every((w) => hay.includes(w))) return null;
        const label = normalizeSearch(it.label);
        const score = label.startsWith(q) ? 0 : label.includes(q) ? 1 : 2;
        return { it, score };
      })
      .filter((x): x is { it: PaletteItem; score: number } => x !== null)
      .sort((a, b) => a.score - b.score)
      .map((x) => x.it);
  }, [items, query]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(index: number) {
    const item = filtered[index];
    if (!item) return;
    onClose();
    item.run();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/20 px-4 pt-[12vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh"
        className="w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-overlay)]"
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, filtered.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(active);
            } else if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
          placeholder={placeholder}
          aria-label="Tìm lệnh"
          className="w-full border-b border-line bg-surface px-4 py-3 text-[15px] outline-none placeholder:text-ink-3"
        />
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5" role="listbox">
          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-ink-3">Không có kết quả.</p>
          )}
          {filtered.map((it, i) => {
            const showGroup = i === 0 || filtered[i - 1].group !== it.group;
            return (
              <div key={it.id}>
                {showGroup && (
                  <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
                    {it.group}
                  </p>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  data-index={i}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(i)}
                  className={cx(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm",
                    i === active ? "bg-accent-soft text-accent-ink" : "text-ink",
                  )}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center text-[15px]" aria-hidden="true">
                    {it.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{it.label}</span>
                    {it.hint ? <span className="block truncate text-xs text-ink-3">{it.hint}</span> : null}
                  </span>
                  {it.shortcut ? (
                    <kbd className="shrink-0 rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">
                      {it.shortcut}
                    </kbd>
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t border-line bg-canvas px-3 py-1.5 text-[11px] text-ink-3">
          <span>↑↓ chọn</span>
          <span>Enter chạy</span>
          <span>Esc đóng</span>
        </div>
      </div>
    </div>
  );
}
