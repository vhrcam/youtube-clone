"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { unsaveReport } from "@/lib/actions/insights";
import type { Report as Data, SpecialReport } from "@/lib/insights";
import { DETAILED, type Dimension, dimensionName, DIMENSIONS, isMoney, METRICS, parseReport, periodLabel, reportHref, reportParams, type ReportQuery, RETENTION, SEGMENTS, SPECIALS, type Special, switchTo } from "@/lib/insightTypes";
import { secondary } from "../styles";
import Switch from "../Switch";
import { Breakdown, Preset } from "./Breakdown";
import { GroupDialog, SaveDialog } from "./Dialogs";
import { box, Choice, ContentList, Dropdown, Filters, type Group, MetricPicker, type Options, PeriodPicker, type Playlist, type Video } from "./Pickers";

type Props = {
  q: ReportQuery;
  channel: { name: string; avatar: string | null };
  back: string;
  months: string[];
  videos: Video[];
  playlists: Playlist[];
  groups: Group[];
  options: Options;
  saved: { id: string; name: string; query: string }[];
  report: Data | null;
  special: (SpecialReport & { text: string }) | null;
};

const POPULAR: [string, Partial<ReportQuery>][] = [
  ["Top content in the last 28 days", { by: "content" }],
  ["Top traffic sources in the last 28 days", { by: "source" }],
  ["Top geographies in the last 28 days", { by: "geography" }],
];
const icon = "flex size-10 items-center justify-center rounded-full hover:bg-hover";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-medium">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export default function Report({ q, channel, back, months, videos, playlists, groups, options, saved, report, special }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{ group: Group | null } | null>(null);
  const go = (patch: Partial<ReportQuery>) => {
    const next = { ...q, special: null, ...patch };
    if (patch.by && patch.by !== q.by && !patch.sort) Object.assign(next, switchTo(patch.by, q.by));
    if (next.vs === next.entity) next.vs = null;
    start(() => router.push(reportHref(next), { scroll: false }));
  };
  const find = (entity: string) => {
    const [kind, id] = entity.split(":");
    const one = (kind === "video" ? videos : kind === "playlist" ? playlists : []).find((x) => x.id === id);
    return { thumbnail: one?.thumbnail, name: one?.title ?? (kind === "group" ? groups.find((g) => g.id === id)?.name : null) ?? channel.name };
  };
  const query = reportParams(q);
  const detailed = q.by === "detail" || DETAILED[q.filters.source ?? ""];
  const dimensions = Object.fromEntries(Object.entries(DIMENSIONS).filter(([by]) => (by === "detail" ? detailed : report?.partner || !isMoney(by as Dimension)))) as Record<Dimension, string>;
  const kept = saved.find((s) => s.query === query);
  const suggested = q.special ? SPECIALS[q.special] : `${dimensionName(q)} • ${periodLabel(q.period)}`;
  const text = report?.text ?? special?.text ?? "";
  const views = report ? `${q.by}|${q.period}|${q.entity}|${q.vs}|${q.sort}|${q.up}|${JSON.stringify(q.filters)}` : q.special;
  const chosen = find(q.entity);
  const graph = q.special === "retention" && q.entity.startsWith("video:");
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-studio-bg text-text">
      <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 border-b border-studio-border bg-studio-bg pr-3 pl-6">
        <h1 className="min-w-0 flex-1 truncate text-xl font-medium">Advanced mode</h1>
        <Dropdown
          name="Reports"
          className={secondary}
          align="right"
          panel="w-[300px]"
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
        <Link href={back} aria-label="Close" title="Close" className={icon}>
          <Icon name="close" />
        </Link>
      </header>
      <div className={`flex flex-1 flex-col transition-opacity lg:flex-row ${pending ? "opacity-60" : ""}`}>
        <aside className="shrink-0 space-y-6 px-6 py-6 lg:w-[248px] lg:pr-0">
          {!q.special &&
            (q.vs ? (
              <div className="flex h-9 items-center gap-1 rounded-full bg-chip pr-1 pl-4 text-sm font-medium">
                <span className="min-w-0 flex-1 truncate">vs. {q.vs === "previous" ? "previous period" : find(q.vs).name}</span>
                <button type="button" aria-label="Remove comparison" onClick={() => go({ vs: null })} className="flex size-7 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={18} />
                </button>
              </div>
            ) : (
              <Dropdown name="Add comparison" className={`${secondary} w-full`} panel="w-[min(400px,calc(100vw-48px))]" label="Add comparison">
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
                      channel={q.entity === "channel" ? undefined : channel.name}
                      videos={videos.filter((v) => q.entity !== `video:${v.id}`)}
                      playlists={playlists.filter((p) => q.entity !== `playlist:${p.id}`)}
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
          <Section title="Controls">
            <Dropdown
              name="Choose content"
              className={box}
              panel="w-[min(480px,calc(100vw-48px))]"
              label={
                <>
                  {chosen.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={chosen.thumbnail} alt="" className="h-7 w-12 shrink-0 rounded object-cover" />
                  ) : (
                    q.entity === "channel" && <Avatar src={channel.avatar} name={channel.name} size={28} />
                  )}
                  <span className="min-w-0 flex-1 truncate">{chosen.name}</span>
                  <Icon name="chevronDown" size={20} className="shrink-0" />
                </>
              }
            >
              {(close) => (
                <ContentList
                  channel={channel.name}
                  videos={videos}
                  playlists={playlists}
                  groups={groups}
                  current={q.entity}
                  onPick={(entity) => {
                    go({ entity, by: entity.startsWith("video") && q.by === "content" ? "source" : entity.startsWith("playlist") && q.by === "playlist" ? "content" : q.by, ...(q.special && { special: q.special }) });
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
            {graph || q.special === "realtime" || q.special === "first24" ? (
              <p className="text-sm text-muted">{text}</p>
            ) : (
              <PeriodPicker key={q.period} value={q.period} text={text} months={months} onChange={(period) => go({ period, special: q.special, ...(period === "lifetime" && q.vs === "previous" && { vs: null }) })} />
            )}
          </Section>
          {graph && (
            <>
              <Section title="Metrics">
                <Choice name="Metrics" className={box} value={q.view} options={RETENTION} onChange={(view) => go({ special: q.special, view })} />
              </Section>
              {q.view === "absolute" && (
                <Section title="Segments">
                  <Choice name="Segments" className={box} value={q.segment} options={SEGMENTS} onChange={(segment) => go({ special: q.special, segment })} />
                </Section>
              )}
            </>
          )}
          {report && (
            <>
              <Section title="Breakdown">
                <Choice name="Breakdown" className={box} value={q.by} options={dimensions} onChange={(by) => go({ by })} />
              </Section>
              <Section title="Metrics">
                <MetricPicker columns={q.columns} available={report.available} onChange={(columns) => go({ columns })} />
              </Section>
              <Section title="Filters">
                <Filters filters={q.filters} options={options} onChange={(filters) => go({ filters })} />
              </Section>
            </>
          )}
        </aside>
        <main className="min-w-0 flex-1 px-6 pt-2 pb-10 lg:pl-14">
          <div className="flex h-16 items-center gap-1">
            <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{graph ? RETENTION[q.view] : q.special ? SPECIALS[q.special] : `${METRICS[report?.metric ?? q.metric].label} by ${dimensionName(q)}`}</h2>
            {report && (
              <div className="mr-3 flex items-center gap-2 text-sm text-muted">
                Show chart
                <Switch on={q.chart !== "none"} label="Show chart" onChange={() => go({ chart: q.chart === "none" ? "line" : "none" })} />
              </div>
            )}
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
            <Dropdown name="Export current view" className={icon} align="right" panel="w-72" label={<Icon name="download" />}>
              {(close) => (
                <a href={`/api/studio/report?${query}`} download onClick={close} role="menuitem" className="flex h-11 items-center px-4 text-sm hover:bg-hover">
                  Comma-separated values (.csv)
                </a>
              )}
            </Dropdown>
          </div>
          {report && (
            <Breakdown
              key={views}
              q={q}
              data={report}
              names={{ now: q.vs === "previous" ? report.text : chosen.name, before: q.vs === "previous" ? (report.beforeText ?? "") : find(q.vs ?? "channel").name }}
              own={playlists.map((p) => p.id)}
              go={go}
            />
          )}
          {special && q.special && <Preset key={`${views}${q.entity}${q.period}${q.view}${q.segment}`} kind={q.special} data={special} open={(id) => go({ entity: `video:${id}`, by: "source", special: q.special === "retention" && !graph ? q.special : null })} />}
        </main>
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
