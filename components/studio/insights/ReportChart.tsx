"use client";

import { useEffect, useRef, useState } from "react";

export type Line = { key: string; label: string; slot: number | "main"; values: (number | null)[]; tip?: string };

const SIDE = 60;
const BOTTOM = 30;
const TOP = 10;
const UNDER = 31;

export const seriesColor = (slot: Line["slot"]) => (slot ? `var(--viz-${slot})` : "var(--muted)");

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

const STEPS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

function niceTop(max: number, time: boolean, whole: boolean) {
  if (!max) return time ? 60 : 3;
  if (time) return [3, 15, 30, 45, 60, 90, 180, 360, 540, 900, 1800, 3600].find((t) => t >= max) ?? Math.ceil(max / 10_800) * 10_800;
  const pow = 10 ** Math.floor(Math.log10(max / 3));
  return STEPS.map((m) => m * pow).find((s) => s * 3 >= max && (!whole || Number.isInteger(s)))! * 3;
}

export default function ReportChart({
  lines,
  labels,
  tips = labels,
  kind,
  stack = true,
  time = false,
  whole = false,
  height = 220,
  axis = "left",
  under,
  format,
  tick = format,
  cap,
  typical,
  marks = [],
  head,
  hover,
  onHover,
  onPick,
}: {
  lines: Line[];
  labels: string[];
  tips?: string[];
  kind: "line" | "bar";
  stack?: boolean;
  time?: boolean;
  whole?: boolean;
  height?: number;
  axis?: "left" | "right";
  under?: (x: (index: number) => number) => React.ReactNode;
  format: (value: number) => string;
  tick?: (value: number) => string;
  cap?: number;
  typical?: { low: number[]; high: number[] } | null;
  marks?: { from: number; to: number }[];
  head?: number;
  hover: number | null;
  onHover: (index: number | null) => void;
  onPick?: (index: number) => void;
}) {
  const [box, width] = useWidth();
  const count = labels.length;
  const start = axis === "left" ? SIDE : 0;
  const plot = Math.max(0, width - SIDE);
  const base = TOP + height;
  const floor = under ? base + UNDER : base;
  const full = floor + BOTTOM;
  const stacked = kind === "bar" && stack;
  const sums = labels.map((_, i) => lines.reduce((sum, l) => sum + (l.values[i] ?? 0), 0));
  const ends = stacked
    ? labels.flatMap((_, i) => [1, -1].map((s) => s * lines.reduce((sum, l) => sum + Math.max(0, s * (l.values[i] ?? 0)), 0)))
    : [...lines.map((l) => l.values), typical?.high ?? []].flatMap((values) => values.map((v) => v ?? 0));
  const peak = Math.max(0, ...ends);
  const low = Math.min(0, ...ends);
  const capped = cap && peak <= cap && peak > cap * 0.6;
  const step = capped ? cap / 4 : niceTop(Math.max(peak, -low), time, whole) / 3;
  const up = capped ? 4 : low ? Math.ceil(peak / step) : 3;
  const down = Math.ceil(-low / step);
  const slot = plot / Math.max(1, count);
  const x = (i: number) => start + (kind === "bar" ? (i + 0.5) * slot : count < 2 ? plot / 2 : (i / (count - 1)) * plot);
  const y = (v: number) => TOP + (Math.max(0, up - v / step) / (up + down)) * height;
  const bar = Math.max(1, Math.min(24, slot * 0.7));
  const apart = Math.max(100, ...labels.map((l) => l.length * 9 + 12));
  const gap = Math.ceil((apart * (count - 1)) / plot);
  const shown = Math.min(count, 7, Math.max(2, Math.floor((count - 1) / gap) + 1));
  const marked = [...new Set(Array.from({ length: shown }, (_, k) => (shown < 2 ? 0 : Math.round((k * (count - 1)) / (shown - 1)))))];
  const at = hover != null && hover < count ? hover : null;
  const point = (clientX: number, el: Element) => {
    const left = clientX - el.getBoundingClientRect().left;
    onHover(Math.max(0, Math.min(count - 1, kind === "bar" ? Math.floor(left / slot) : Math.round((left / Math.max(1, plot)) * (count - 1)))));
  };
  const listed = at == null ? [] : lines.filter((l) => l.values[at] != null);
  return (
    <div ref={box} className="relative" style={{ height: full }}>
      {width > 0 && (
        <svg width={width} height={full} role="img" aria-label={`Chart of ${lines.map((l) => l.label).join(", ") || "no data"}`} className="block">
          {Array.from({ length: up + down + 1 }, (_, i) => (i - down) * step).map((v) => (
            <g key={v}>
              <line x1={start} x2={start + plot} y1={Math.round(y(v)) + 0.5} y2={Math.round(y(v)) + 0.5} className={v ? "stroke-studio-border" : "stroke-muted"} />
              <text x={axis === "left" ? start - 14 : plot + 20} y={y(v) + 4} textAnchor={axis === "left" ? "end" : "start"} className="fill-muted text-xs">
                {tick(v)}
              </text>
            </g>
          ))}
          {under && <line x1={start} x2={start + plot} y1={floor + 0.5} y2={floor + 0.5} className="stroke-studio-border" />}
          {marked.map((i, k) => {
            const first = k === 0 && kind === "line";
            const last = k === marked.length - 1 && k > 0 && kind === "line";
            return (
              <g key={i}>
                <line x1={x(i)} x2={x(i)} y1={floor} y2={floor + 5} className="stroke-muted" />
                <text x={x(i)} y={floor + 21} textAnchor={first ? "start" : last ? "end" : "middle"} className="fill-muted text-xs">
                  {labels[i]}
                </text>
              </g>
            );
          })}
          {typical && <path d={`M${typical.high.map((v, i) => `${x(i)},${y(v)}`).join("L")}L${typical.low.map((v, i) => `${x(i)},${y(v)}`).reverse().join("L")}Z`} className="fill-muted" opacity={0.3} />}
          {marks.map((m) => (
            <rect key={m.from} x={x(m.from)} width={Math.max(2, x(m.to) - x(m.from))} y={TOP} height={height} className="fill-[var(--viz-main)]" opacity={0.18} />
          ))}
          {at != null && kind === "line" && <line x1={x(at)} x2={x(at)} y1={TOP} y2={base} className="stroke-muted" />}
          {kind === "line"
            ? lines.map((l) => {
                const d = l.values.map((v, i) => (v == null ? "" : `${i && l.values[i - 1] != null ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)).join("");
                return (
                  <g key={l.key} style={{ color: seriesColor(l.slot) }}>
                    {lines.length === 1 && count > 1 && <path d={`${d}L${x(count - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="currentColor" opacity={0.15} />}
                    <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {marks.map((m) => (
                      <path key={m.from} d={`M${l.values.slice(m.from, m.to + 1).map((v, i) => `${x(m.from + i)},${y(v ?? 0)}`).join("L")}`} fill="none" stroke="currentColor" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
                    ))}
                    {(at != null || count === 1) && l.values[at ?? 0] != null && <circle cx={x(at ?? 0)} cy={y(l.values[at ?? 0]!)} r={5} fill="currentColor" className="stroke-studio-card" strokeWidth={2} />}
                  </g>
                );
              })
            : labels.map((_, i) => {
                const level = [0, 0];
                const each = stacked ? bar : Math.max(1, (bar - (lines.length - 1) * 2) / Math.max(1, lines.length));
                return (
                  <g key={i} opacity={at == null || at === i ? 1 : 0.55}>
                    {lines.map((l, n) => {
                      const value = l.values[i] ?? 0;
                      if (!value) return null;
                      const s = Math.sign(value);
                      const from = stacked ? level[s < 0 ? 1 : 0] : 0;
                      level[s < 0 ? 1 : 0] += value;
                      const end = y(from + value);
                      const h = Math.max(1, Math.abs(y(from) - end) - (from ? 2 : 0));
                      const left = x(i) - bar / 2 + (stacked ? 0 : n * (each + 2));
                      const r = Math.min(4, each / 2, h);
                      const last = !stacked || lines.slice(n + 1).every((m) => (m.values[i] ?? 0) * s <= 0);
                      return last ? (
                        <path key={l.key} fill={seriesColor(l.slot)} d={`M${left},${end + s * h}V${end + s * r}Q${left},${end} ${left + r},${end}H${left + each - r}Q${left + each},${end} ${left + each},${end + s * r}V${end + s * h}Z`} />
                      ) : (
                        <rect key={l.key} fill={seriesColor(l.slot)} x={left} y={Math.min(end, end + s * h)} width={each} height={h} />
                      );
                    })}
                  </g>
                );
              })}
          {head != null && <path d={`M${x(head) - 5},${TOP - 8}h10l-5,7ZM${x(head)},${TOP}V${base}`} className="fill-text stroke-text" strokeWidth={1.5} />}
          <rect
            x={start}
            width={plot}
            height={base}
            fill="transparent"
            tabIndex={0}
            aria-label={`Move with the arrow keys to read each point${onPick ? ", and press Enter to play from there" : ""}`}
            className={`outline-none ${onPick ? "cursor-pointer" : ""}`}
            onClick={() => at != null && onPick?.(at)}
            onPointerMove={(e) => point(e.clientX, e.currentTarget)}
            onPointerLeave={() => onHover(null)}
            onBlur={() => onHover(null)}
            onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
              if (step) onHover(Math.max(0, Math.min(count - 1, (at ?? (step > 0 ? -1 : count)) + step)));
              if (e.key === "Enter" && at != null) onPick?.(at);
            }}
          />
        </svg>
      )}
      {width > 0 && under && <div className="absolute inset-x-0" style={{ top: base + 7 }}>{under(x)}</div>}
      {at != null && listed.length > 0 && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 w-max max-w-[300px] rounded-md border border-studio-border bg-studio-card px-3 py-2 text-xs shadow-[0_4px_16px_rgba(0,0,0,0.2)]"
          style={x(at) > width / 2 ? { right: width - x(at) + 14 } : { left: x(at) + 14 }}
        >
          <p className="text-muted">{tips[at]}</p>
          {listed.map((l) => (
            <p key={l.key} className="mt-1.5 flex items-center gap-2">
              <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: seriesColor(l.slot) }} />
              <span className="font-medium tabular-nums">{format(l.values[at]!)}</span>
              <span className="min-w-0 truncate text-muted">{l.tip ?? l.label}</span>
            </p>
          ))}
          {typical && (
            <p className="mt-1.5 flex items-center gap-2">
              <span className="h-2 w-3 shrink-0 rounded-sm bg-muted/40" />
              <span className="font-medium tabular-nums">
                {format(typical.low[at])} – {format(typical.high[at])}
              </span>
              <span className="text-muted">Typical</span>
            </p>
          )}
          {stacked && listed.length > 1 && (
            <p className="mt-1.5 flex items-center gap-2 border-t border-studio-border pt-1.5">
              <span className="w-3 shrink-0" />
              <span className="font-medium tabular-nums">{format(sums[at])}</span>
              <span className="text-muted">Total shown</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
