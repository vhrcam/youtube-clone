"use client";

import { useEffect, useRef, useState } from "react";

export type Line = { key: string; label: string; slot: number; values: (number | null)[]; tip?: string };

const HEIGHT = 240;
const RIGHT = 56;
const BOTTOM = 26;
const TOP = 10;

export const seriesColor = (slot: number) => (slot ? `var(--viz-${slot})` : "var(--muted)");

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

function niceTop(max: number, time: boolean) {
  if (!max) return time ? 60 : 4;
  if (time) return ([4, 20, 40, 60, 120, 240, 480, 600, 1200, 2400, 3600].find((t) => t >= max) ?? Math.ceil(max / 3600) * 3600);
  const pow = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s * 4 >= max)!;
  return step * 4;
}

export default function ReportChart({
  lines,
  labels,
  tips = labels,
  kind,
  stack = true,
  time = false,
  format,
  tick = format,
  cap,
  hover,
  onHover,
}: {
  lines: Line[];
  labels: string[];
  tips?: string[];
  kind: "line" | "bar";
  stack?: boolean;
  time?: boolean;
  format: (value: number) => string;
  tick?: (value: number) => string;
  cap?: number;
  hover: number | null;
  onHover: (index: number | null) => void;
}) {
  const [box, width] = useWidth();
  const count = labels.length;
  const plot = Math.max(0, width - RIGHT);
  const stacked = kind === "bar" && stack;
  const sums = labels.map((_, i) => lines.reduce((sum, l) => sum + (l.values[i] ?? 0), 0));
  const peak = Math.max(0, ...(stacked ? sums : lines.flatMap((l) => l.values.map((v) => v ?? 0))));
  const top = cap && peak <= cap && peak > cap * 0.6 ? cap : niceTop(peak, time);
  const slot = plot / Math.max(1, count);
  const x = (i: number) => (kind === "bar" ? (i + 0.5) * slot : count < 2 ? plot / 2 : (i / (count - 1)) * plot);
  const y = (v: number) => TOP + (1 - Math.min(v, top) / top) * HEIGHT;
  const bar = Math.max(1, Math.min(24, slot * 0.7));
  const every = Math.max(1, Math.ceil(count / Math.max(2, Math.floor(plot / 110))));
  const at = hover != null && hover < count ? hover : null;
  const point = (clientX: number, el: Element) => {
    const left = clientX - el.getBoundingClientRect().left;
    onHover(Math.max(0, Math.min(count - 1, kind === "bar" ? Math.floor(left / slot) : Math.round((left / Math.max(1, plot)) * (count - 1)))));
  };
  const listed = at == null ? [] : lines.filter((l) => l.values[at] != null);
  return (
    <div ref={box} className="relative" style={{ height: HEIGHT + TOP + BOTTOM }}>
      {width > 0 && (
        <svg width={width} height={HEIGHT + TOP + BOTTOM} role="img" aria-label={`Chart of ${lines.map((l) => l.label).join(", ") || "no data"}`} className="block">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={t}>
              <line x1={0} x2={plot} y1={Math.round(y(t * top)) + 0.5} y2={Math.round(y(t * top)) + 0.5} className="stroke-studio-border" />
              <text x={plot + 10} y={y(t * top) + 4} className="fill-muted text-xs">
                {tick(t * top)}
              </text>
            </g>
          ))}
          {labels.map((label, i) =>
            i % every === 0 && (i === 0 || plot - x(i) > 40 || i === count - 1) ? (
              <text key={i} x={x(i) < 24 ? 0 : x(i)} y={HEIGHT + TOP + 19} textAnchor={x(i) < 24 ? "start" : "middle"} className="fill-muted text-xs">
                {label}
              </text>
            ) : null,
          )}
          {at != null && kind === "line" && <line x1={x(at)} x2={x(at)} y1={TOP} y2={TOP + HEIGHT} className="stroke-muted" />}
          {kind === "line"
            ? lines.map((l) => {
                const d = l.values.map((v, i) => (v == null ? "" : `${i && l.values[i - 1] != null ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)).join("");
                return (
                  <g key={l.key} style={{ color: seriesColor(l.slot) }}>
                    {lines.length === 1 && count > 1 && <path d={`${d}L${x(count - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="currentColor" opacity={0.1} />}
                    <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {(at != null || count === 1) && l.values[at ?? 0] != null && <circle cx={x(at ?? 0)} cy={y(l.values[at ?? 0]!)} r={5} fill="currentColor" className="stroke-studio-card" strokeWidth={2} />}
                  </g>
                );
              })
            : labels.map((_, i) => {
                let base = 0;
                const each = stacked ? bar : Math.max(1, (bar - (lines.length - 1) * 2) / Math.max(1, lines.length));
                return (
                  <g key={i} opacity={at == null || at === i ? 1 : 0.55}>
                    {lines.map((l, n) => {
                      const value = l.values[i] ?? 0;
                      if (!value) return null;
                      const from = stacked ? base : 0;
                      base += value;
                      const [y0, y1] = [y(from), y(from + value)];
                      const h = Math.max(1, y0 - y1 - (stacked && from ? 2 : 0));
                      const left = x(i) - bar / 2 + (stacked ? 0 : n * (each + 2));
                      const r = Math.min(4, each / 2, h);
                      const last = !stacked || lines.slice(n + 1).every((m) => !m.values[i]);
                      return last ? (
                        <path key={l.key} fill={seriesColor(l.slot)} d={`M${left},${y1 + h}V${y1 + r}Q${left},${y1} ${left + r},${y1}H${left + each - r}Q${left + each},${y1} ${left + each},${y1 + r}V${y1 + h}Z`} />
                      ) : (
                        <rect key={l.key} fill={seriesColor(l.slot)} x={left} y={y1} width={each} height={h} />
                      );
                    })}
                  </g>
                );
              })}
          <rect
            width={plot}
            height={HEIGHT + TOP}
            fill="transparent"
            tabIndex={0}
            aria-label="Move with the arrow keys to read each point"
            className="outline-none"
            onPointerMove={(e) => point(e.clientX, e.currentTarget)}
            onPointerLeave={() => onHover(null)}
            onBlur={() => onHover(null)}
            onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
              if (step) onHover(Math.max(0, Math.min(count - 1, (at ?? (step > 0 ? -1 : count)) + step)));
            }}
          />
        </svg>
      )}
      {at != null && listed.length > 0 && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 w-max max-w-[300px] rounded-md border border-studio-border bg-studio-card px-3 py-2 text-xs shadow-[0_4px_16px_rgba(0,0,0,0.2)]"
          style={x(at) > plot / 2 ? { right: width - x(at) + 14 } : { left: x(at) + 14 }}
        >
          <p className="text-muted">{tips[at]}</p>
          {listed.map((l) => (
            <p key={l.key} className="mt-1.5 flex items-center gap-2">
              <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: seriesColor(l.slot) }} />
              <span className="font-medium tabular-nums">{format(l.values[at]!)}</span>
              <span className="min-w-0 truncate text-muted">{l.tip ?? l.label}</span>
            </p>
          ))}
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
