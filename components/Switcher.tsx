"use client";
import React, { useEffect, useRef, useState } from "react";
import type { Facts } from "@/lib/types";
import { cx } from "./ui";

/** Owns its own open state and ref, so desktop and mobile instances never fight. */
export default function Switcher({
  merchants, idx, onPick, wide, onDark,
}: { merchants: Facts[]; idx: number; onPick: (i: number) => void; wide?: boolean; onDark?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const m = merchants[idx].merchant;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cx(
          "state flex items-center gap-[10px] rounded-md transition-colors text-left",
          onDark ? "bg-white/10 text-white" : "bg-surface-c text-ink",
          wide ? "w-full p-[9px]" : "h-[40px] pl-[9px] pr-[11px] max-w-[240px]"
        )}
      >
        <span className={cx("w-[28px] h-[28px] rounded-sm text-[11px] font-bold flex items-center justify-center shrink-0",
          onDark ? "bg-white text-primary" : "bg-primary text-primary-on")}>
          {m.initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold truncate leading-tight">{m.name}</span>
          {wide && <span className={cx("block text-[11.5px] truncate mt-[2px]", onDark ? "text-white/60" : "text-ink-3")}>{m.area}</span>}
        </span>
        <svg width="9" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".7"
          className={cx("shrink-0 transition-transform", open && "rotate-180")}>
          <path d="M1 1l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-40 left-0 mt-2 min-w-[272px] bg-surface-lowest rounded-lg shadow-overlay overflow-hidden">
          {merchants.map((f, i) => (
            <button
              key={f.merchant.merchant_id}
              onClick={() => { onPick(i); setOpen(false); }}
              className={cx("state w-full flex items-center gap-[11px] px-[13px] py-[12px] text-left text-ink transition-colors",
                i > 0 && "border-t border-outline-variant",
                i === idx && "bg-primary-container text-primary-onContainer")}
            >
              <span className={cx("w-[28px] h-[28px] rounded-sm text-[11px] font-bold flex items-center justify-center shrink-0",
                i === idx ? "bg-primary text-primary-on" : "bg-surface-c text-ink-2")}>
                {f.merchant.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold truncate">{f.merchant.name}</span>
                <span className="block text-[11.5px] opacity-70 truncate mt-[1px]">{f.merchant.category}</span>
              </span>
              {i === idx && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#006C4E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
