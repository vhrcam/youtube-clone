"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { formatDuration } from "@/lib/format";
import type { Report as Data, ReportRow, SpecialReport, Values } from "@/lib/insights";
import { bucketLabel, CENTS, CHARTS, DETAILED, dimensionName, FILTERS, formatMetric, formatTick, GRAINS, isMoney, type Metric, METRICS, type ReportQuery, type Sort, type Special } from "@/lib/insightTypes";
import { secondary } from "../styles";
import { Choice, MetricPicker } from "./Pickers";
import ReportChart, { type Line, seriesColor } from "./ReportChart";

const SHOWN = 5;
const SLOTS = 8;
const SHARED: Metric[] = ["views", "hours", "subscribers", "revenue", "adRevenue", "supers"];
const DECIMAL: Metric[] = ["hours", "average", "percentage", "ctr", "stayed", ...CENTS];
const cell = "h-10 border-r border-studio-border px-5 text-right tabular-nums whitespace-nowrap";
const head = "border-r border-studio-border px-5 py-2 text-xs font-normal text-muted";

function Change({ now, before, metric }: { now: number | null | undefined; before: number | null | undefined; metric: Metric }) {
  const share = before && now != null ? (now - before) / Math.abs(before) : null;
  return (
    <span className="block text-xs font-normal text-muted">
      vs {formatMetric(metric, before)}
      {share != null && Math.abs(share) >= 0.0005 && ` ${share > 0 ? "↑" : "↓"} ${Math.abs(share * 100).toFixed(share < 1 && share > -1 ? 1 : 0)}%`}
    </span>
  );
}

function Name({ row, open }: { row: { label: string; duration?: number; thumbnail?: string; short?: boolean }; open?: () => void }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {row.thumbnail && (
        <span className="relative h-8 w-14 shrink-0 overflow-hidden rounded bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={row.thumbnail} alt="" className={`size-full ${row.short ? "object-contain" : "object-cover"}`} />
          {row.duration != null && <span className="absolute right-0.5 bottom-0.5 rounded bg-black/60 px-1 text-xs leading-4 font-medium text-white">{formatDuration(row.duration)}</span>}
        </span>
      )}
      {open ? (
        <button type="button" onClick={open} title={row.label} className="truncate text-blue hover:underline">
          {row.label}
        </button>
      ) : (
        <span className="truncate">{row.label}</span>
      )}
    </span>
  );
}

function usePicks(rows: { key: string }[]) {
  const [picks, setPicks] = useState(() => new Map(rows.slice(0, SHOWN).map((r, i) => [r.key, i + 1])));
  const toggle = (key: string) => {
    const next = new Map(picks);
    if (!next.delete(key)) {
      const free = Array.from({ length: SLOTS }, (_, i) => i + 1).find((s) => ![...next.values()].includes(s));
      if (!free) return toast(`You can compare up to ${SLOTS} at a time`);
      next.set(key, free);
    }
    setPicks(next);
  };
  return [picks, toggle] as const;
}

const Check = ({ label, slot, onChange }: { label: string; slot: number | undefined; onChange: () => void }) => (
  <input type="checkbox" aria-label={`Show ${label} on the chart`} checked={slot != null} onChange={onChange} className="size-4 shrink-0" style={{ accentColor: slot == null ? undefined : seriesColor(slot) }} />
);

function Legend({ lines }: { lines: Line[] }) {
  if (lines.length < 2) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
      {lines.map((l) => (
        <li key={l.key} className="flex max-w-[260px] items-center gap-2">
          <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: seriesColor(l.slot) }} />
          <span className="truncate">{l.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function Breakdown({ q, data, names, own, go }: { q: ReportQuery; data: Data; names: { now: string; before: string }; own: string[]; go: (patch: Partial<ReportQuery>) => void }) {
  const [picks, toggle] = usePicks(data.rows);
  const compared = data.beforeText != null;
  const plottable = q.by !== "date" && !compared;
  const [total, setTotal] = useState(!plottable || !data.rows.length);
  const [hover, setHover] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const { metric } = data;
  const lines: Line[] = [
    ...(total || !plottable ? [{ key: "total", label: compared ? names.now : "Total", slot: plottable ? 0 : ("main" as const), values: data.total.series }] : []),
    ...(compared ? [{ key: "before", label: names.before, slot: 2, values: data.buckets.map((_, i) => data.total.beforeSeries[i] ?? null) }] : []),
    ...(plottable ? data.rows.filter((r) => picks.has(r.key) && r.series.length).map((r) => ({ key: r.key, label: r.label, slot: picks.get(r.key)!, values: r.series })) : []),
  ];
  const drill = (row: ReportRow) => {
    if (q.by === "content") return () => go({ entity: `video:${row.key}`, by: "source", vs: null });
    if (q.by === "playlist") return own.includes(row.key) ? () => go({ entity: `playlist:${row.key}`, by: "content", sort: q.sort, vs: null }) : undefined;
    if (!row.key || q.by === "date" || q.by === "detail" || isMoney(q.by)) return undefined;
    if (q.by === "source" && DETAILED[row.key]) return () => go({ filters: { ...q.filters, source: row.key }, by: "detail" });
    const key = q.by as (typeof FILTERS)[number];
    return () => go({ filters: { ...q.filters, [key]: row.key }, by: q.entity.startsWith("video") ? "date" : "content" });
  };
  const sorted = (sort: Sort) => (q.sort === sort ? (q.up ? "ascending" : "descending") : "none");
  const sorter = (sort: Sort, label: string, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => go({ sort, up: q.sort === sort ? !q.up : false, ...(sort in METRICS && { metric: sort as Metric }) })}
      className={q.sort === sort ? "font-medium text-text" : "enabled:hover:text-text"}
    >
      {label}
      {q.sort === sort && <span aria-hidden> {q.up !== (sort === "name") ? "↑" : "↓"}</span>}
    </button>
  );
  const cells = (values: Values, before: Values | null | undefined, whole?: Values) =>
    q.columns.map((m) => (
      <td key={m} className={cell}>
        {formatMetric(m, values[m])}
        {whole && !before && SHARED.includes(m) && <span className="ml-3 inline-block w-11 text-muted">{Number(whole[m]) > 0 && values[m] != null ? `${((values[m] / Number(whole[m])) * 100).toFixed(1)}%` : ""}</span>}
        {before && values[m] != null && <Change now={values[m]} before={before[m]} metric={m} />}
      </td>
    ));
  return (
    <>
      {q.chart !== "none" && (
        <>
          <div className="flex justify-end gap-3">
            <Choice name="Chart type" value={q.chart} options={CHARTS} icon={q.chart === "bar" ? "barChart" : "lineChart"} align="right" panel="w-48" onChange={(chart) => go({ chart })} />
            <Choice name="Date view" value={q.grain} options={GRAINS} align="right" panel="w-48" onChange={(grain) => go({ grain })} />
          </div>
          <div className="mt-6 mb-5">
            <ReportChart
              lines={lines}
              labels={data.buckets.map((b) => bucketLabel(b, q.grain))}
              tips={data.buckets.map((b, i) => `${bucketLabel(b, q.grain, true)}${compared && data.beforeBuckets[i] && data.beforeBuckets[i] !== b ? ` vs ${bucketLabel(data.beforeBuckets[i], q.grain, true)}` : ""}`)}
              kind={q.chart}
              stack={!compared && !(total && plottable) && !["average", "listAverage", "percentage", "ctr", "stayed", "viewers", "rpm", "cpm", "playbackCpm"].includes(metric)}
              time={metric === "average" || metric === "listAverage"}
              whole={!DECIMAL.includes(metric)}
              cap={metric === "percentage" || metric === "stayed" ? 100 : undefined}
              format={(v) => formatMetric(metric, v)}
              tick={(v) => formatTick(metric, v)}
              hover={hover}
              onHover={setHover}
            />
            {compared && <Legend lines={lines} />}
          </div>
        </>
      )}
      <div className="-mr-6 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-studio-border align-bottom">
              <th className={`${head} relative w-[390px] min-w-[300px] pl-0 text-left`} aria-sort={sorted("name")}>
                {sorter("name", dimensionName(q))}
                {q.by === "content" && (
                  <span className="mt-2 flex gap-3 [&>button+button]:border-l [&>button+button]:border-studio-border [&>button+button]:pl-3">
                    {sorter("duration", "Duration")}
                    {sorter("published", "Publish date")}
                  </span>
                )}
                <div className="absolute top-1/2 right-2 -translate-y-1/2">
                  <MetricPicker add columns={q.columns} available={data.available} onChange={(columns) => go({ columns })} />
                </div>
              </th>
              {q.columns.map((m) => (
                <th key={m} className={`${head} min-w-[128px] text-right`} aria-sort={sorted(m)}>
                  <span className="inline-block max-w-[130px]">
                    {sorter(m, METRICS[m].label, !data.available[m])}
                    {m === "revenue" && <Icon name="watchLater" size={16} className="ml-1 inline align-text-bottom text-text" />}
                  </span>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-studio-border font-bold">
              <td className="border-r border-studio-border">
                <span className="flex items-center gap-3">
                  {plottable && <Check label="Total" slot={total ? 0 : undefined} onChange={() => setTotal(!total)} />}
                  Total
                </span>
              </td>
              {cells(data.total.values, data.total.before)}
              <td />
            </tr>
            {data.rows.slice(0, all ? undefined : 50).map((r) => (
              <tr key={r.key} className="border-b border-studio-border hover:bg-chip/50">
                <td className="max-w-0 border-r border-studio-border pr-3">
                  <span className="flex items-center gap-3">
                    {plottable && <Check label={r.label} slot={picks.get(r.key)} onChange={() => toggle(r.key)} />}
                    <Name row={r} open={drill(r)} />
                  </span>
                </td>
                {cells(r.values, r.before, data.total.values)}
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.rows.length && <p className="py-16 text-center text-sm text-muted">Nothing to show for these dates</p>}
      {!all && data.rows.length > 50 && (
        <button type="button" onClick={() => setAll(true)} className={`${secondary} mt-4`}>
          Show {data.rows.length - 50} more
        </button>
      )}
    </>
  );
}

export function Preset({ kind, data, open }: { kind: Special; data: SpecialReport; open: (videoId: string) => void }) {
  const [picks, toggle] = usePicks(data.series);
  const [hover, setHover] = useState<number | null>(null);
  const people = kind === "demographics";
  const listed = data.rows.some((r) => data.series.some((s) => s.key === r.key));
  const percent = data.unit === "percent";
  const lines = data.series.flatMap((s, i) => (people ? [{ ...s, slot: [1, 2, 4][i] }] : picks.has(s.key) ? [{ ...s, slot: picks.get(s.key)! }] : []));
  return (
    <>
      <div className="mt-6 mb-5">
        {data.series.length > 0 ? (
          <>
            <ReportChart
              lines={lines}
              labels={data.labels.map((l) => (kind === "retention" ? l.replace(" of the video", "") : l))}
              tips={data.labels}
              kind={people || kind === "realtime" ? "bar" : "line"}
              whole={!percent}
              format={(v) => (percent ? `${v.toFixed(1)}%` : Math.round(v).toLocaleString("en-US"))}
              tick={(v) => (percent ? `${Math.round(v * 10) / 10}%` : formatTick("views", v))}
              cap={kind === "retention" ? 100 : undefined}
              typical={data.typical}
              hover={hover}
              onHover={setHover}
            />
            {!listed && <Legend lines={lines} />}
          </>
        ) : (
          <p className="py-16 text-center text-sm text-muted">{kind === "first24" ? "None of these videos have views from their first 24 hours" : "Not enough views to show this report"}</p>
        )}
      </div>
      {data.rows.length > 0 && (
        <div className="-mr-6 overflow-x-auto border-t border-studio-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-studio-border align-bottom">
                <th className={`${head} w-[390px] min-w-[300px] pl-0 text-left`}>{data.name}</th>
                {data.columns.map((c) => (
                  <th key={c} className={`${head} text-right`}>
                    {c}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.key} className="border-b border-studio-border hover:bg-chip/50">
                  <td className="max-w-0 border-r border-studio-border pr-3">
                    <span className="flex items-center gap-3">
                      {listed && data.series.some((s) => s.key === r.key) && <Check label={r.label} slot={picks.get(r.key)} onChange={() => toggle(r.key)} />}
                      <Name row={r} open={r.thumbnail ? () => open(r.key) : undefined} />
                    </span>
                  </td>
                  {r.cells.map((c, i) => (
                    <td key={i} className={cell}>
                      {c}
                    </td>
                  ))}
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
