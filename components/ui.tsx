"use client";
import React, { useEffect, useRef, useState } from "react";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Tonal surface. Depth comes from the surface ramp, not from shadows. */
export function Panel({
  children, className, title, action, flush, tone = "low", bordered = true,
}: {
  children: React.ReactNode; className?: string; title?: string; action?: React.ReactNode;
  flush?: boolean; tone?: "low" | "lowest" | "container" | "none"; bordered?: boolean;
}) {
  const bg = { low: "bg-surface-low", lowest: "bg-surface-lowest", container: "bg-surface-c", none: "" }[tone];
  return (
    <section className={cx(bg, bordered && "border border-outline-variant", "rounded-lg", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-4 px-5 h-[52px] border-b border-outline-variant">
          {title && <h2 className="text-[14px] font-semibold tracking-[-.01em] text-ink">{title}</h2>}
          {action}
        </header>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("text-label uppercase text-ink-3", className)}>{children}</div>;
}

export function Delta({ v, suffix = "%", invert }: { v: number; suffix?: string; invert?: boolean }) {
  const good = invert ? v < 0 : v > 0;
  const flat = Math.abs(v) < 0.05;
  return (
    <span className={cx("inline-flex items-center gap-[3px] text-[12.5px] font-bold tnum",
      flat ? "text-ink-3" : good ? "text-pos" : "text-neg")}>
      {!flat && (
        <svg width="9" height="9" viewBox="0 0 10 10" fill="none" className={cx(v < 0 && "rotate-180")}>
          <path d="M5 1.5 9 8H1z" fill="currentColor" />
        </svg>
      )}
      {Math.abs(v)}{suffix}
    </span>
  );
}

/** Counts up on mount and whenever the value changes. Jumps straight there under reduced motion. */
export function CountUp({ to, format, className }: { to: number; format: (n: number) => string; className?: string }) {
  const [v, setV] = useState(to);
  const from = useRef(to);
  useEffect(() => {
    if (reducedMotion()) { setV(to); from.current = to; return; }
    const a = from.current, t0 = performance.now(), dur = 400;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setV(a + (to - a) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step); else from.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span className={className}>{format(Math.round(v))}</span>;
}

export function Figure({
  value, label, delta, sub, size = "lg", tone, animate,
}: {
  value: string; label: string; delta?: React.ReactNode; sub?: string;
  size?: "lg" | "md"; tone?: "neg" | "pos"; animate?: { to: number; format: (n: number) => string };
}) {
  const cls = cx(
    "tnum",
    size === "lg" ? "text-figure" : "text-figureSm",
    tone === "neg" ? "text-neg" : tone === "pos" ? "text-pos" : "text-ink"
  );
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex items-baseline gap-[10px] mt-[8px] flex-wrap">
        {animate ? <CountUp to={animate.to} format={animate.format} className={cls} /> : <span className={cls}>{value}</span>}
        {delta}
      </div>
      {sub && <div className="text-[12.5px] text-ink-3 mt-[6px]">{sub}</div>}
    </div>
  );
}

export function Button({
  children, onClick, variant = "primary", size = "md", disabled, full,
}: {
  children: React.ReactNode; onClick?: () => void;
  variant?: "primary" | "secondary" | "tonal" | "quiet" | "done"; size?: "md" | "sm"; disabled?: boolean; full?: boolean;
}) {
  const v = {
    primary: "bg-primary text-primary-on",
    secondary: "bg-surface-lowest text-ink border border-outline",
    tonal: "bg-brand-container text-brand-onContainer",
    quiet: "bg-transparent text-ink-2",
    done: "bg-pos text-white",
  }[variant];
  return (
    <button onClick={onClick} disabled={disabled}
      className={cx("state inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none",
        size === "md" ? "h-[40px] px-[18px] text-[13.5px]" : "h-[32px] px-[13px] text-[12.5px]",
        full && "w-full", v)}>
      {children}
    </button>
  );
}

export function Segmented<T extends string | number>({
  options, value, onChange,
}: { options: { k: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex p-[3px] bg-surface-c rounded-md">
      {options.map((o) => (
        <button key={String(o.k)} onClick={() => onChange(o.k)}
          className={cx("state px-[12px] h-[28px] rounded-sm text-[12.5px] font-semibold transition-colors",
            value === o.k ? "bg-primary text-primary-on" : "text-ink-2")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const BADGE: Record<string, string> = {
  neutral: "bg-surface-high text-ink-2",
  neg: "bg-neg-container text-neg-on",
  pos: "bg-pos-container text-pos-on",
  warn: "bg-warn-container text-warn-on",
  brand: "bg-brand-container text-brand-onContainer",
  primary: "bg-primary-container text-primary-onContainer",
};

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof BADGE | string; children: React.ReactNode }) {
  return (
    <span className={cx("inline-flex items-center h-[24px] px-[9px] rounded-sm text-[11.5px] font-bold whitespace-nowrap",
      BADGE[tone] ?? BADGE.neutral)}>
      {children}
    </span>
  );
}

export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr className="bg-surface-c">
          {head.map((h, i) => (
            <th key={h} className={cx("text-label uppercase text-ink-3 px-3 py-[10px]",
              i === 0 ? "text-left rounded-l-sm" : "text-right", i === head.length - 1 && "rounded-r-sm")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, ri) => (
          <tr key={ri} className="border-b border-outline-variant last:border-0 hover:bg-surface-low transition-colors">
            {r.map((c, ci) => (
              <td key={ci} className={cx("px-3 py-[13px] text-[13.5px]",
                ci === 0 ? "text-left text-ink font-semibold" : "text-right tnum text-ink-2")}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Skeleton({ w = "100%", h = 13 }: { w?: string; h?: number }) {
  return <div className="rounded-xs bg-surface-high animate-breathe" style={{ width: w, height: h }} />;
}
