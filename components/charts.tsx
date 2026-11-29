"use client";
import React, { useId } from "react";
import { cx } from "./ui";

const GRID = "#C2CBD6";
const PRIMARY = "#002E6E";
const PEER = "#727785";

/** Revenue against the peer cohort. Primary line draws in on mount. */
export function RevenueChart({
  data, height = 220,
}: { data: { date: string; revenue: number; cohortIndex: number }[]; height?: number }) {
  const W = 760, H = height, PL = 56, PR = 12, PT = 14, PB = 28;
  if (data.length < 2) return null;

  const rev = data.map((d) => d.revenue);
  const meanR = rev.reduce((a, b) => a + b, 0) / rev.length;
  const meanC = data.reduce((a, b) => a + b.cohortIndex, 0) / data.length || 1;
  const peer = data.map((d) => (d.cohortIndex / meanC) * meanR);
  const top = Math.max(...rev, ...peer) * 1.08;

  const x = (i: number) => PL + (i / (data.length - 1)) * (W - PL - PR);
  const y = (v: number) => PT + (1 - v / top) * (H - PT - PB);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const ticks = [0, 0.5, 1].map((f) => f * top);
  const short = (n: number) => (n >= 100000 ? "₹" + (n / 100000).toFixed(1) + "L" : n >= 1000 ? "₹" + Math.round(n / 1000) + "K" : "₹" + Math.round(n));
  const every = Math.max(1, Math.floor(data.length / 6));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full block" style={{ height }} preserveAspectRatio="none">
      <defs>
        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={PRIMARY} stopOpacity=".18" />
          <stop offset="100%" stopColor={PRIMARY} stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
          <text x={PL - 10} y={y(t) + 3.5} textAnchor="end" fontSize="11" fill="#727785" fontWeight="600">{short(t)}</text>
        </g>
      ))}
      <path d={`${line(rev)}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="url(#revFill)" />
      <path d={line(peer)} fill="none" stroke={PEER} strokeWidth="1.5" strokeDasharray="5 4" opacity=".75" />
      <path className="chart-line" pathLength={1} d={line(rev)} fill="none" stroke={PRIMARY}
        strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) =>
        i % every === 0 || i === data.length - 1 ? (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#727785" fontWeight="600">{d.date}</text>
        ) : null
      )}
    </svg>
  );
}

export function Legend({ items }: { items: { color: string; label: string; dash?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-2 text-[12px] text-ink-2 font-semibold">
          <span className="inline-block w-[16px] h-0" style={{ borderTop: `2.5px ${i.dash ? "dashed" : "solid"} ${i.color}` }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** The peak row carries the accent. Everything else recedes. */
export function Bars({
  rows, color = PRIMARY, peak,
}: { rows: { label: string; value: number; sub?: string; display?: string }[]; color?: string; peak?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-[14px]">
      {rows.map((r) => {
        const hot = peak === r.label;
        return (
          <div key={r.label}>
            <div className="flex items-baseline justify-between mb-[7px] gap-3">
              <span className={cx("text-[13px]", hot ? "font-bold text-ink" : "font-medium text-ink-2")}>{r.label}</span>
              <span className="text-[13px] font-bold tnum text-ink shrink-0">
                {r.display ?? r.value}{r.sub && <span className="text-ink-3 font-semibold ml-2">{r.sub}</span>}
              </span>
            </div>
            <div className="h-[8px] rounded-full bg-surface-high overflow-hidden">
              <div className="h-full rounded-full bar-fill" style={{ width: (r.value / max) * 100 + "%", background: hot ? color : "#C2C6D6" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Columns({
  rows, format, height = 160,
}: { rows: { label: string; value: number; highlight?: boolean }[]; format: (n: number) => string; height?: number }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="flex items-end gap-3" style={{ height }}>
      {rows.map((r) => (
        <div key={r.label} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
          <span className={cx("text-[13px] font-bold mb-[8px] tnum", r.highlight ? "text-primary" : "text-ink-2")}>{format(r.value)}</span>
          <div className="w-full rounded-t-sm transition-all duration-500"
            style={{ height: Math.max(10, (r.value / max) * (height - 58)), background: r.highlight ? PRIMARY : "#E2E2E9" }} />
          <span className="text-[11px] text-ink-3 font-semibold mt-[8px] text-center leading-tight truncate w-full">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// sequential navy -> cyan ramp, so density reads at a glance
const RAMP = ["#E8E7EF", "#224585", "#3d5d9e", "#5776b9", "#006686", "#0081a8", "#009ccc"];

export function Heatmap({ heat }: { heat: number[][] }) {
  const hours = Array.from({ length: 17 }, (_, i) => i + 6);
  const max = Math.max(...heat.flat(), 1);
  const colorOf = (v: number) => {
    if (v < 0.02) return RAMP[0];
    const i = Math.min(RAMP.length - 1, 1 + Math.floor(v * (RAMP.length - 1.001)));
    return RAMP[i];
  };
  return (
    <div className="min-w-[460px]">
      <div className="flex gap-[4px] pl-[36px] mb-[6px]">
        {hours.map((h) => (
          <div key={h} className="flex-1 text-[10px] text-ink-3 text-center font-semibold">
            {h % 4 === 2 ? (h % 12 === 0 ? 12 : h % 12) + (h < 12 ? "a" : "p") : ""}
          </div>
        ))}
      </div>
      {heat.map((row, di) => (
        <div key={di} className="flex items-center gap-[4px] mb-[4px]">
          <div className="w-[32px] shrink-0 text-[10.5px] text-ink-3 font-bold">{DAYS[di]}</div>
          {hours.map((h) => (
            <div key={h} className="flex-1 h-[18px] rounded-xs" style={{ background: colorOf(row[h] / max) }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Split({ parts, total: totalLabel }: { parts: { label: string; value: number; color: string }[]; total?: string }) {
  const total = parts.reduce((a, b) => a + b.value, 0) || 1;
  return (
    <div>
      <div className="flex h-[10px] gap-[2px]">
        {parts.map((p) => (
          <div key={p.label} className="rounded-full bar-fill" style={{ width: (p.value / total) * 100 + "%", background: p.color }} />
        ))}
      </div>
      <div className="mt-4 space-y-[11px]">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-[10px]">
            <span className="w-[10px] h-[10px] rounded-xs shrink-0" style={{ background: p.color }} />
            <span className="text-[13px] text-ink-2 flex-1 min-w-0">{p.label}</span>
            <span className="text-[13px] font-bold text-ink tnum">{p.value}</span>
            <span className="text-[12px] text-ink-3 w-[36px] text-right tnum font-semibold">{Math.round((p.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
      {totalLabel && <div className="mt-4 pt-3 border-t border-outline-variant text-[12.5px] text-ink-3">{totalLabel}</div>}
    </div>
  );
}

export function Spark({ values, negative }: { values: number[]; negative?: boolean }) {
  const uid = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const max = Math.max(...values), min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - ((v - min) / span) * 24] as const);
  const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join("");
  const stroke = negative ? "#B4271F" : "#006C4E";
  const id = "sp" + uid;
  return (
    <svg viewBox="0 0 100 30" className="w-full h-[32px]" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity=".12" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d}L100,30L0,30Z`} fill={`url(#${id})`} />
      {/* no draw-in here: pathLength normalisation and non-scaling-stroke inside a
          stretched viewBox make the dash pattern compute against rendered geometry */}
      <path d={d} fill="none" stroke={stroke}
        strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
