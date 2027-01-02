import Link from "next/link";
import Avatar from "@/components/Avatar";
import { formatAgo, formatSubscribers, formatViews } from "@/lib/format";
import type { bellRates, viewerTastes } from "@/lib/audience";
import type { breakdowns } from "@/lib/insights";
import { periodLabel, type ReportQuery, reportHref } from "@/lib/insightTypes";
import { Bars, Panel, Shares } from "./AnalyticsParts";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ROW = "flex items-center gap-4 px-6 py-2 text-sm hover:bg-hover";

type Parts = Awaited<ReturnType<typeof breakdowns<"age" | "gender" | "geography" | "device" | "subscription" | "subtitles">>>;
type Props = {
  q: Partial<ReportQuery> & { period: string };
  links: boolean;
  now: number;
  hours: number[][];
  parts: Parts;
  bells: Awaited<ReturnType<typeof bellRates>> | undefined;
  tastes: Awaited<ReturnType<typeof viewerTastes>> | undefined;
};

const byTime = (rows: Parts["age"]) => rows.toSorted((a, b) => b.time - a.time).map((r) => ({ label: r.label, share: r.time }));

function Hours({ hours }: { hours: number[][] }) {
  const max = Math.max(1, ...hours.flat());
  return (
    <Panel title="When your viewers are on YouTube">
      <div className="px-6 pb-5">
        <p className="mb-3 text-sm text-muted">Your local time · Last 28 days</p>
        <div className="grid grid-cols-[32px_repeat(24,1fr)] gap-0.5 text-[10px] text-muted">
          {hours.map((row, d) => (
            <div key={d} className="contents">
              <span className="leading-4">{DAYS[d]}</span>
              {row.map((n, h) => (
                <span key={h} title={`${DAYS[d]} ${h}:00`} className="h-4 rounded-sm bg-[var(--viz-main)]" style={{ opacity: 0.08 + (n / max) * 0.92 }} />
              ))}
            </div>
          ))}
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center">
              {h % 6 === 0 ? `${h}h` : ""}
            </span>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function Tastes({ tastes: { formats, channels, videos }, now }: { tastes: NonNullable<Props["tastes"]>; now: number }) {
  const empty = <p className="px-6 pt-4 pb-10 text-center text-sm text-muted">Not enough viewers to show this report</p>;
  return (
    <>
      <Panel title="Channels that your audience watches">
        <p className="px-6 pb-2 text-sm text-muted">Last 28 days</p>
        <div className="pb-4">
          {channels.length
            ? channels.map((c) => (
                <Link key={c.id} href={`/@${c.handle}`} className={ROW}>
                  <Avatar src={c.avatar} name={c.name} size={36} />
                  <span className="min-w-0">
                    <span className="block truncate">{c.name}</span>
                    <span className="text-xs text-muted">{formatSubscribers(c.subscribers)}</span>
                  </span>
                </Link>
              ))
            : empty}
        </div>
      </Panel>
      <Panel title="What your audience watches">
        <p className="px-6 pb-2 text-sm text-muted">Last 7 days</p>
        <div className="pb-4">
          {videos.length
            ? videos.map((v) => (
                <Link key={v.id} href={v.short ? `/shorts/${v.id}` : `/watch?v=${v.id}`} className={ROW}>
                  <span className="flex w-16 shrink-0 justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={v.thumbnail} alt="" className={`h-9 rounded object-cover ${v.short ? "w-5" : "w-16"}`} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate">{v.title}</span>
                    <span className="block truncate text-xs text-muted">
                      {v.channel} • {formatViews(v.views)} • {formatAgo(v.published, now)}
                    </span>
                  </span>
                </Link>
              ))
            : empty}
        </div>
      </Panel>
      <Shares
        title="Formats your viewers watch on YouTube"
        note="Last 28 days"
        rows={
          channels.length
            ? [
                { label: "Videos", share: formats.video },
                { label: "Shorts", share: formats.short },
                { label: "Live streams", share: formats.live },
              ]
            : []
        }
      />
    </>
  );
}

export default function AudienceReport({ q, links, now, hours, parts, bells, tastes }: Props) {
  const more = (to: Partial<ReportQuery>) => (links ? reportHref({ ...q, metric: "hours", sort: "hours", ...to }) : undefined);
  const note = `Watch time · ${periodLabel(q.period)}`;
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
      <div className="min-w-0 space-y-6">
        <Hours hours={hours} />
        {bells !== undefined && (
          <Shares
            title="Subscriber bell notifications"
            empty="Not enough subscribers to show this report"
            rows={
              bells
                ? [
                    { label: "Subscribers who turned on “All notifications” for your channel", share: bells.bell },
                    { label: "Subscribers who turned on “All notifications” for your channel and enabled YouTube notifications", share: bells.reached },
                  ]
                : []
            }
          />
        )}
        <Panel title="Age and gender" more={parts.age.length ? more({ special: "demographics" }) : undefined}>
          <div className="px-6 pb-5">
            {parts.age.length ? (
              <>
                <p className="pb-2 text-sm text-muted">{note}</p>
                <Bars rows={byTime(parts.gender)} />
                <hr className="my-3 border-studio-border" />
                <Bars rows={parts.age.toSorted((a, b) => a.label.localeCompare(b.label)).map((r) => ({ label: r.label, share: r.time }))} />
              </>
            ) : (
              <p className="py-6 text-center text-sm text-muted">Not enough demographic data to show this report</p>
            )}
          </div>
        </Panel>
        <Shares title="Top geographies" note={note} rows={byTime(parts.geography).slice(0, 5)} more={more({ by: "geography" })} />
      </div>
      <div className="min-w-0 space-y-6">
        <Shares title="Device type" note={note} rows={byTime(parts.device)} more={more({ by: "device" })} />
        <Shares title="Watch time from subscribers" note={note} rows={byTime(parts.subscription)} more={more({ by: "subscription" })} />
        {tastes && <Tastes tastes={tastes} now={now} />}
        <Shares title="Top subtitle/CC languages" note={note} rows={byTime(parts.subtitles).slice(0, 5)} more={more({ by: "subtitles" })} />
      </div>
    </div>
  );
}
