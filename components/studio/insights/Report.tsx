"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { unsaveReport } from "@/lib/actions/insights";
import type { Report as Data, ReportRow, SpecialReport, Values } from "@/lib/insights";
import { bucketLabel, CHARTS, defaultSort, type Dimension, DIMENSIONS, FILTERS, formatMetric, formatTick, GRAINS, type Metric, METRICS, parseReport, periodLabel, reportHref, reportParams, type ReportQuery, SPECIALS, type Special } from "@/lib/insightTypes";
import { GroupDialog, SaveDialog } from "./Dialogs";
import { Choice, ColumnPicker, ContentList, Dropdown, FilterBar, type Group, type Options, PeriodPicker, pill, type Video } from "./Pickers";
import ReportChart, { type Line, seriesColor } from "./ReportChart";

type Props = {
  q: ReportQuery;
  channel: string;
  back: string;
  months: string[];
  videos: Video[];
  groups: Group[];
  options: Options;
  saved: { id: string; name: string; query: string }[];
  report: Data | null;
  special: (SpecialReport & { text: string }) | null;
};

const SHOWN = 5;
const SLOTS = 8;
const METRIC_NAMES = Object.fromEntries(Object.entries(METRICS).map(([k, m]) => [k, m.label])) as Record<Metric, string>;
const POPULAR: [string, Partial<ReportQuery>][] = [
  ["Top content in the last 28 days", { by: "content" }],
  ["Top traffic sources in the last 28 days", { by: "source" }],
  ["Top geographies in the last 28 days", { by: "geography" }],
];
const icon = "flex size-10 items-center justify-center rounded-full hover:bg-hover";
const cellBase = "px-4 py-2.5 text-right tabular-nums whitespace-nowrap";

function Change({ now, before, metric }: { now: number | null | undefined; before: number | null | undefined; metric: Metric }) {
  const share = before && now != null ? (now - before) / before : null;
  return (
    <span className="block text-xs text-muted">
      vs {formatMetric(metric, before)}
      {share != null && Math.abs(share) >= 0.0005 && ` ${share > 0 ? "↑" : "↓"} ${Math.abs(share * 100).toFixed(share < 1 && share > -1 ? 1 : 0)}%`}
    </span>
  );
}

function Name({ row, open }: { row: Pick<ReportRow, "label" | "detail" | "thumbnail" | "short">; open?: () => void }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {row.thumbnail && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.thumbnail} alt="" className={`h-9 shrink-0 rounded-sm object-cover ${row.short ? "w-5" : "w-16"}`} />
      )}
      <span className="min-w-0">
        {open ? (
          <button type="button" onClick={open} className="line-clamp-1 max-w-full text-left text-blue hover:underline">
            {row.label}
          </button>
        ) : (
          <span className="line-clamp-1">{row.label}</span>
        )}
        {row.detail && <span className="block truncate text-xs text-muted">{row.detail}</span>}
      </span>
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
  <input type="checkbox" aria-label={`Show ${label} on the chart`} checked={slot != null} onChange={onChange} className="size-[18px] shrink-0 align-middle" style={{ accentColor: slot == null ? undefined : seriesColor(slot) }} />
);

function Legend({ lines, dates }: { lines: Line[]; dates?: boolean }) {
  if (lines.length < 2 && !dates) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
      {lines.map((l) => (
        <li key={l.key} className="flex max-w-[260px] items-center gap-2">
          <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: seriesColor(l.slot) }} />
          <span className="truncate">{l.label}</span>
        </li>
      ))}
    </ul>
  );
}

function Breakdown({ q, data, names, go }: { q: ReportQuery; data: Data; names: { now: string; before: string }; go: (patch: Partial<ReportQuery>) => void }) {
  const [picks, toggle] = usePicks(data.rows);
  const compared = data.beforeText != null;
  const plottable = q.by !== "date" && !compared;
  const [total, setTotal] = useState(!plottable || !data.rows.length);
  const [hover, setHover] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const { metric } = data;
  const lines: Line[] = [
    ...(total || !plottable ? [{ key: "total", label: compared ? names.now : "Total", slot: plottable ? 0 : 1, values: data.total.series }] : []),
    ...(compared ? [{ key: "before", label: names.before, slot: 2, values: data.buckets.map((_, i) => data.total.beforeSeries[i] ?? null) }] : []),
    ...(plottable ? data.rows.filter((r) => picks.has(r.key) && r.series.length).map((r) => ({ key: r.key, label: r.label, slot: picks.get(r.key)!, values: r.series })) : []),
  ];
  const labels = data.buckets.map((b) => bucketLabel(b, q.grain));
  const tips = data.buckets.map((b, i) => (compared && data.beforeBuckets[i] && data.beforeBuckets[i] !== b ? `${bucketLabel(b, q.grain, true)} vs ${bucketLabel(data.beforeBuckets[i], q.grain, true)}` : bucketLabel(b, q.grain, true)));
  const chart = (m: Metric, list: Line[]) => (
    <ReportChart
      lines={list}
      labels={labels}
      tips={tips}
      kind={q.chart === "bar" ? "bar" : "line"}
      stack={!compared && !(total && plottable) && !["average", "percentage", "ctr", "viewers"].includes(m)}
      time={m === "average"}
      whole={!["hours", "average", "percentage", "ctr", "revenue"].includes(m)}
      cap={m === "percentage" ? 100 : undefined}
      format={(v) => formatMetric(m, v)}
      tick={(v) => formatTick(m, v)}
      hover={hover}
      onHover={setHover}
    />
  );
  const drill = (row: ReportRow) => {
    if (q.by === "content") return () => go({ entity: `video:${row.key}`, by: "source", vs: null });
    if (q.by === "date" || q.by === "playlist") return undefined;
    const key = q.by as (typeof FILTERS)[number];
    return () => go({ filters: { ...q.filters, [key]: row.key }, by: q.entity.startsWith("video") ? "date" : "content" });
  };
  const sortBy = (sort: Metric | "name") => go({ sort, up: q.sort === sort ? !q.up : false });
  const arrow = (key: Metric | "name") => (q.sort === key ? <span aria-hidden> {q.up !== (key === "name") ? "↑" : "↓"}</span> : null);
  const cells = (values: Values, before: Values | null | undefined) =>
    q.columns.map((m) => (
      <td key={m} className={cellBase}>
        {formatMetric(m, values[m])}
        {before && values[m] != null && <Change now={values[m]} before={before[m]} metric={m} />}
      </td>
    ));
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-6 pt-4">
        <Choice name="Metric" value={metric} options={METRIC_NAMES} disabled={(m) => !data.available[m]} onChange={(m) => go({ metric: m, ...(q.second === m && { second: null }), ...(!q.columns.includes(m) && { columns: [...q.columns, m] }) })} />
        <Choice<Metric | "none">
          name="Secondary metric"
          value={q.second ?? "none"}
          options={{ none: "Select secondary metric", ...METRIC_NAMES }}
          disabled={(m) => m !== "none" && (m === metric || !data.available[m])}
          onChange={(m) => go({ second: m === "none" ? null : m })}
        />
        <span className="flex-1" />
        {q.chart !== "none" && (
          <>
            <Choice name="Chart type" value={q.chart} options={CHARTS} onChange={(chart) => go({ chart })} />
            <Choice name="Date view" value={q.grain} options={GRAINS} onChange={(grain) => go({ grain })} />
          </>
        )}
        <button type="button" onClick={() => go({ chart: q.chart === "none" ? "line" : "none" })} className={pill}>
          {q.chart === "none" ? "Show chart" : "Hide chart"}
        </button>
      </div>
      {q.chart !== "none" && (
        <div className="px-6 pt-4 pb-2">
          {chart(metric, lines)}
          <Legend lines={lines} />
          {q.second && data.available[q.second] && (
            <div className="mt-4">
              <p className="mb-1 text-sm">{METRICS[q.second].label}</p>
              {chart(q.second, [{ key: "second", label: METRICS[q.second].label, slot: 7, values: data.total.second }])}
            </div>
          )}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-y border-studio-border text-xs text-muted">
              <th className="sticky left-0 z-10 w-[36%] min-w-[260px] bg-studio-card px-6 py-3 text-left font-normal" aria-sort={q.sort === "name" ? (q.up ? "descending" : "ascending") : "none"}>
                <button type="button" onClick={() => sortBy("name")} className="hover:text-text">
                  {DIMENSIONS[q.by]}
                  {arrow("name")}
                </button>
              </th>
              {q.columns.map((m) => (
                <th key={m} className="px-4 py-3 text-right font-normal" aria-sort={q.sort === m ? (q.up ? "ascending" : "descending") : "none"}>
                  <button type="button" disabled={!data.available[m]} onClick={() => sortBy(m)} className={`text-right ${q.sort === m ? "font-medium text-text" : "enabled:hover:text-text"}`}>
                    {METRICS[m].label}
                    {arrow(m)}
                  </button>
                </th>
              ))}
              <th className="w-14 pr-4 text-text">
                <ColumnPicker columns={q.columns} available={data.available} onChange={(columns) => go({ columns })} />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-studio-border font-medium">
              <td className="sticky left-0 z-10 bg-studio-card px-6 py-3">
                <span className="flex items-center gap-4">
                  {plottable && <Check label="Total" slot={total ? 0 : undefined} onChange={() => setTotal(!total)} />}
                  Total
                </span>
              </td>
              {cells(data.total.values, data.total.before)}
              <td />
            </tr>
            {data.rows.slice(0, all ? undefined : 50).map((r) => (
              <tr key={r.key} className="border-b border-studio-border hover:bg-hover">
                <td className="sticky left-0 z-10 max-w-0 bg-studio-card px-6 py-2">
                  <span className="flex items-center gap-4">
                    {plottable && <Check label={r.label} slot={picks.get(r.key)} onChange={() => toggle(r.key)} />}
                    <Name row={r} open={drill(r)} />
                  </span>
                </td>
                {cells(r.values, r.before)}
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.rows.length && <p className="py-16 text-center text-sm text-muted">Nothing to show for these dates</p>}
      {!all && data.rows.length > 50 && (
        <button type="button" onClick={() => setAll(true)} className="mx-6 my-4 h-9 rounded-full border border-studio-border px-4 text-sm font-medium hover:bg-hover">
          Show {data.rows.length - 50} more
        </button>
      )}
    </>
  );
}

function Preset({ kind, data, open }: { kind: Special; data: SpecialReport; open: (videoId: string) => void }) {
  const [picks, toggle] = usePicks(data.series);
  const [hover, setHover] = useState<number | null>(null);
  const people = kind === "demographics";
  const lines = data.series.flatMap((s, i) => (people ? [{ ...s, slot: [1, 2, 4][i] }] : picks.has(s.key) ? [{ ...s, slot: picks.get(s.key)! }] : []));
  const format = (v: number) => (data.unit === "percent" ? `${v.toFixed(1)}%` : Math.round(v).toLocaleString("en-US"));
  return (
    <>
      <div className="px-6 pt-6 pb-2">
        {data.series.length > 0 ? (
          <>
            <ReportChart lines={lines} labels={data.labels.map((l) => (kind === "retention" ? l.replace(" of the video", "") : l))} tips={data.labels} kind={people || kind === "realtime" ? "bar" : "line"} format={format} tick={(v) => (data.unit === "percent" ? `${Math.round(v * 10) / 10}%` : formatTick("views", v))} cap={kind === "retention" ? 100 : undefined} hover={hover} onHover={setHover} />
            <Legend lines={lines} />
          </>
        ) : (
          <p className="py-16 text-center text-sm text-muted">{kind === "first24" ? "None of these videos have views from their first 24 hours" : "Not enough views to show this report"}</p>
        )}
      </div>
      {data.rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-y border-studio-border text-xs text-muted">
                <th className="px-6 py-3 text-left font-normal">{people ? "Viewer age" : "Content"}</th>
                {data.columns.map((c) => (
                  <th key={c} className="px-4 py-3 text-right font-normal last:pr-6">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.key} className="border-b border-studio-border hover:bg-hover">
                  <td className="w-2/5 max-w-0 px-6 py-2.5">
                    <span className="flex items-center gap-4">
                      {!people && data.series.some((s) => s.key === r.key) && <Check label={r.label} slot={picks.get(r.key)} onChange={() => toggle(r.key)} />}
                      <Name row={r} open={people ? undefined : () => open(r.key)} />
                    </span>
                  </td>
                  {r.cells.map((c, i) => (
                    <td key={i} className={`${cellBase} last:pr-6`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function Report({ q, channel, back, months, videos, groups, options, saved, report, special }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{ group: Group | null } | null>(null);
  const go = (patch: Partial<ReportQuery>) => {
    const next = { ...q, special: null, ...patch };
    if (patch.by && patch.by !== q.by && !patch.sort) Object.assign(next, { sort: defaultSort(patch.by), up: false });
    if (next.vs === next.entity) next.vs = null;
    start(() => router.push(reportHref(next), { scroll: false }));
  };
  const nameOf = (entity: string) => {
    const [kind, id] = entity.split(":");
    return (kind === "video" ? videos.find((v) => v.id === id)?.title : kind === "group" ? groups.find((g) => g.id === id)?.name : null) ?? channel;
  };
  const query = reportParams(q);
  const kept = saved.find((s) => s.query === query);
  const suggested = q.special ? SPECIALS[q.special] : `${DIMENSIONS[q.by]} • ${periodLabel(q.period)}`;
  const text = report?.text ?? special?.text ?? "";
  const views = report ? `${q.by}|${q.period}|${q.entity}|${q.vs}|${q.sort}|${q.up}|${JSON.stringify(q.filters)}` : q.special;
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-studio-card text-text">
      <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-1 border-b border-studio-border bg-studio-card px-3 sm:px-6">
        <Dropdown
          name="Choose content"
          className="flex h-10 w-full max-w-[520px] items-center gap-3 rounded-full bg-chip px-4 text-base hover:bg-chip-hover"
          panel="left-0 w-[min(480px,calc(100vw-24px))]"
          label={
            <>
              <Icon name="search" className="shrink-0" />
              <span className="min-w-0 truncate">{nameOf(q.entity)}</span>
            </>
          }
        >
          {(close) => (
            <ContentList
              channel={channel}
              videos={videos}
              groups={groups}
              current={q.entity}
              onPick={(entity) => {
                go({ entity, by: entity.startsWith("video") && q.by === "content" ? "source" : q.by, ...(q.special && { special: q.special }) });
                close();
              }}
              onNew={() => {
                setEditing({ group: null });
                close();
              }}
              onEdit={(group) => {
                setEditing({ group });
                close();
              }}
            />
          )}
        </Dropdown>
        <span className="flex-1" />
        <Dropdown
          name="Reports"
          panel="right-0 w-[300px]"
          label={
            <>
              Reports
              <Icon name="chevronDown" size={18} />
            </>
          }
        >
          {(close) => {
            const item = (key: string, label: string, href: string, on: boolean, end?: React.ReactNode) => (
              <div key={key} className="flex items-center hover:bg-hover">
                <Link href={href} onClick={close} className={`min-w-0 flex-1 truncate px-4 py-2.5 text-sm ${on ? "font-medium" : ""}`}>
                  {label}
                </Link>
                {end}
              </div>
            );
            const heading = "px-4 pt-3 pb-1 text-xs text-muted";
            return (
              <>
                <p className={heading}>Popular</p>
                {POPULAR.map(([label, patch]) => item(label, label, reportHref(patch), reportHref(patch) === reportHref(q)))}
                <p className={heading}>Special reports</p>
                {(Object.keys(SPECIALS) as Special[]).map((s) => item(s, SPECIALS[s], reportHref({ special: s, entity: q.entity, period: q.period }), q.special === s))}
                <p className={heading}>Saved reports</p>
                {saved.map((s) =>
                  item(
                    s.id,
                    s.name,
                    reportHref(parseReport(Object.fromEntries(new URLSearchParams(s.query)))),
                    s.query === query,
                    <button type="button" aria-label={`Unsave ${s.name}`} title="Unsave report" onClick={() => start(() => unsaveReport(s.id))} className="mr-2 flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                      <Icon name="bookmarkFilled" size={20} />
                    </button>,
                  ),
                )}
                {!saved.length && <p className="px-4 pt-1 pb-2 text-sm text-muted">No saved reports yet</p>}
              </>
            );
          }}
        </Dropdown>
        <button
          type="button"
          aria-label={kept ? "Unsave report" : "Save report"}
          title={kept ? "Unsave report" : "Save report"}
          onClick={() =>
            kept
              ? start(async () => {
                  await unsaveReport(kept.id);
                  toast("Report removed");
                })
              : setSaving(true)
          }
          className={icon}
        >
          <Icon name={kept ? "bookmarkFilled" : "bookmark"} />
        </button>
        <Dropdown name="Export current view" className={icon} panel="right-0 w-72" label={<Icon name="download" />}>
          {(close) => (
            <a href={`/api/studio/report?${query}`} download onClick={close} role="menuitem" className="flex h-11 items-center px-4 text-sm hover:bg-hover">
              Comma-separated values (.csv)
            </a>
          )}
        </Dropdown>
        <Link href={back} aria-label="Close" title="Close" className={icon}>
          <Icon name="close" />
        </Link>
      </header>
      <div className={`transition-opacity ${pending ? "opacity-60" : ""}`}>
        <div className="flex flex-wrap items-center gap-3 border-b border-studio-border px-6 py-3">
          {q.special ? <h1 className="text-lg font-medium">{SPECIALS[q.special]}</h1> : <FilterBar filters={q.filters} options={options} onChange={(filters) => go({ filters })} />}
          <span className="flex-1" />
          {!q.special &&
            (q.vs ? (
              <span className="flex h-9 min-w-0 items-center gap-1 rounded-lg bg-chip pr-1 pl-3 text-sm">
                <span className="max-w-[260px] truncate">vs. {q.vs === "previous" ? "previous period" : nameOf(q.vs)}</span>
                <button type="button" aria-label="Remove comparison" onClick={() => go({ vs: null })} className="flex size-7 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={18} />
                </button>
              </span>
            ) : (
              <Dropdown name="Add comparison" panel="right-0 w-[min(400px,calc(100vw-48px))]" label="Add comparison">
                {(close) => (
                  <>
                    <button
                      type="button"
                      disabled={q.period === "lifetime"}
                      onClick={() => {
                        go({ vs: "previous" });
                        close();
                      }}
                      className="mb-2 flex w-full items-center border-b border-studio-border px-4 pt-1 pb-3 text-left text-sm hover:bg-hover disabled:text-muted"
                    >
                      Previous period
                    </button>
                    <ContentList
                      channel={q.entity === "channel" ? undefined : channel}
                      videos={videos.filter((v) => q.entity !== `video:${v.id}`)}
                      groups={groups.filter((g) => q.entity !== `group:${g.id}`)}
                      current={null}
                      onPick={(entity) => {
                        go({ vs: entity, by: q.by === "content" ? "source" : q.by });
                        close();
                      }}
                    />
                  </>
                )}
              </Dropdown>
            ))}
          {q.special === "realtime" || q.special === "first24" ? (
            <span className="text-sm text-muted">{text}</span>
          ) : (
            <PeriodPicker key={q.period} value={q.period} text={text} months={months} onChange={(period) => go({ period, special: q.special, ...(period === "lifetime" && q.vs === "previous" && { vs: null }) })} />
          )}
        </div>
        {report && (
          <>
            <div role="tablist" className="no-scrollbar flex overflow-x-auto border-b border-studio-border px-3">
              {(Object.keys(DIMENSIONS) as Dimension[]).map((d) => (
                <button key={d} type="button" role="tab" aria-selected={q.by === d} onClick={() => go({ by: d })} className={`h-12 shrink-0 border-b-[3px] px-3 text-sm ${q.by === d ? "border-text font-medium" : "border-transparent text-muted hover:text-text"}`}>
                  {DIMENSIONS[d]}
                </button>
              ))}
            </div>
            <Breakdown key={views} q={q} data={report} names={{ now: q.vs === "previous" ? report.text : nameOf(q.entity), before: q.vs === "previous" ? (report.beforeText ?? "") : nameOf(q.vs ?? "channel") }} go={go} />
          </>
        )}
        {special && q.special && <Preset key={`${views}${q.entity}${q.period}`} kind={q.special} data={special} open={(id) => go({ entity: `video:${id}`, by: "source", special: null })} />}
      </div>
      {saving && <SaveDialog suggested={suggested} query={query} onClose={() => setSaving(false)} />}
      {editing && (
        <GroupDialog
          group={editing.group}
          videos={videos}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            setEditing(null);
            go({ entity: `group:${id}` });
          }}
          onDeleted={(id) => {
            setEditing(null);
            if (q.entity === `group:${id}` || q.vs === `group:${id}`) go({ entity: q.entity === `group:${id}` ? "channel" : q.entity, vs: null });
          }}
        />
      )}
    </div>
  );
}
