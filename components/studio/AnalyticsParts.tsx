import Link from "next/link";
import { formatDuration } from "@/lib/format";
import LiveCount from "./insights/LiveCount";
import { secondary } from "./styles";
import TrendChart from "./TrendChart";

export type Top = { id: string; title: string; thumbnail: string; views: number };

export function Panel({ title, children, more }: { title?: React.ReactNode; children: React.ReactNode; more?: string }) {
  return (
    <section className="flex flex-col rounded-2xl border border-studio-border">
      {title && <h3 className="px-6 pt-5 pb-2 text-lg font-bold">{title}</h3>}
      {children}
      {more && (
        <Link href={more} className={`${secondary} mx-6 mt-auto mb-6 self-start`}>
          See more
        </Link>
      )}
    </section>
  );
}

export function Headline({ title, text }: { title: string; text?: string | null }) {
  return (
    <div className="mx-auto max-w-[770px] pt-4 pb-10 text-center">
      <h2 className="text-2xl leading-8 font-bold">{title}</h2>
      {text && <p className="mt-4 text-base text-muted">{text}</p>}
    </div>
  );
}

export function Realtime({ subscribers, hours, top, more }: { subscribers?: number; hours: number[]; top?: Top[]; more?: string }) {
  const peak = Math.max(1, ...hours);
  const total = hours.reduce((a, b) => a + b, 0);
  return (
    <section className="self-start rounded-2xl border border-studio-border p-4">
      <h3 className="text-lg leading-6 font-bold">Realtime</h3>
      <p className="flex items-center gap-1 text-sm text-muted">
        <span className="size-2 animate-pulse rounded-full bg-[var(--viz-main)]" />
        Updating live
      </p>
      {subscribers != null && (
        <div className="mt-3 border-t border-studio-border pt-4">
          <p className="text-lg leading-6 font-bold">{subscribers.toLocaleString("en-US")}</p>
          <p className="text-sm text-muted">Subscribers</p>
          <LiveCount subscribers={subscribers} />
        </div>
      )}
      <div className="mt-3 border-t border-studio-border pt-4">
        <p className="text-lg leading-6 font-bold">{total.toLocaleString("en-US")}</p>
        <p className="text-sm text-muted">Views · Last 48 hours</p>
        <div role="img" aria-label="Views, last 48 hours" className="mt-4 flex h-8 items-end gap-px border-b border-muted">
          {hours.map((n, i) => (
            <span key={i} title={`${n} view${n === 1 ? "" : "s"}`} className="flex-1 rounded-t-sm bg-[var(--viz-main)]" style={{ height: `${(n / peak) * 100}%` }} />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted">
          <span>-48h</span>
          <span>Now</span>
        </div>
      </div>
      {top && top.length > 0 && (
        <div className="mt-6">
          <p className="flex justify-between text-xs font-medium text-muted">
            <span>Top content</span>
            <span>Views</span>
          </p>
          <ul className="mt-4 space-y-2">
            {top.map((v) => (
              <li key={v.id}>
                <Link href={`/studio/video/${v.id}/analytics`} className="flex items-center gap-3 text-sm hover:underline">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={v.thumbnail} alt="" className="h-8 w-14 shrink-0 rounded object-cover" />
                  <span className="min-w-0 flex-1 truncate">{v.title}</span>
                  <span>{v.views.toLocaleString("en-US")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {more && (
        <Link href={more} className={`${secondary} mt-5`}>
          See more
        </Link>
      )}
    </section>
  );
}

type Share = { label: string; share: number };
type SharesProps = { title: string; note?: string; rows: Share[]; empty?: string; more?: string };

export const Bars = ({ rows }: { rows: Share[] }) =>
  rows.map((r, i) => (
    <div key={i} className="py-2 text-sm">
      <div className="flex justify-between gap-4">
        <span className="line-clamp-2">{r.label}</span>
        <span>{(r.share * 100).toFixed(1)}%</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-chip">
        <div className="h-full rounded-full bg-[var(--viz-main)]" style={{ width: `${r.share * 100}%` }} />
      </div>
    </div>
  ));

export function Shares({ title, note, rows, empty = "Not enough views to show this report", more }: SharesProps) {
  return (
    <Panel title={title} more={rows.length ? more : undefined}>
      <div className="px-6 pb-5">
        {note && rows.length > 0 && <p className="pb-2 text-sm text-muted">{note}</p>}
        {rows.length ? (
          <Bars rows={rows} />
        ) : (
          <p className="py-6 text-center text-sm text-muted">{empty}</p>
        )}
      </div>
    </Panel>
  );
}

export function Retention({ curve, duration, average, more }: { curve: number[] | null; duration: number; average: number; more?: string }) {
  return (
    <Panel title="Audience retention" more={more}>
      <div className="px-6 pb-5">
        <p className="text-sm text-muted">
          Average view duration <span className="text-text">{formatDuration(average)}</span>
          {duration > 0 && ` (${Math.round((average / duration) * 100)}%)`}
        </p>
        {curve ? (
          <div className="mt-4">
            <TrendChart name="Still watching" values={curve.map((n) => n * 100)} labels={curve.map((_, i) => formatDuration((i / 99) * duration))} unit="%" cap={100} />
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted">Not enough views to show audience retention yet</p>
        )}
      </div>
    </Panel>
  );
}

export function Funnel({ impressions, ctr, clicks, hours }: { impressions: number; ctr: number; clicks: number; hours: number }) {
  const steps = [
    { label: "Impressions", value: impressions.toLocaleString("en-US"), detail: `${ctr.toFixed(1)}% click-through rate`, width: "100%" },
    { label: "Views from impressions", value: clicks.toLocaleString("en-US"), detail: `${formatDuration(clicks ? (hours * 3600) / clicks : 0)} average view duration`, width: "72%" },
    { label: "Watch time from impressions (hours)", value: hours.toFixed(1), detail: null, width: "44%" },
  ];
  return (
    <Panel title="Impressions and how they led to watch time">
      {impressions ? (
        <div className="px-6 pt-2 pb-6 text-center">
          {steps.map((s) => (
            <div key={s.label}>
              <div className="mx-auto rounded bg-[color-mix(in_srgb,var(--viz-main)_20%,transparent)] px-2 py-3" style={{ width: s.width }}>
                <p className="text-sm text-muted">{s.label}</p>
                <p className="text-2xl font-bold">{s.value}</p>
              </div>
              {s.detail && <p className="py-2 text-sm">{s.detail}</p>}
            </div>
          ))}
        </div>
      ) : (
        <p className="px-6 pt-4 pb-10 text-center text-sm text-muted">No impressions in this period</p>
      )}
    </Panel>
  );
}

export function TopContent({ title = "Your top content in this period", rows, more }: { title?: string; more?: string; rows: { id: string; title: string; thumbnail: string; views: number; avgDuration: number; duration: number }[] }) {
  return (
    <Panel title={title} more={more}>
      <div className="px-6 pb-5">
        {rows.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-normal">Content</th>
                <th className="hidden w-40 py-2 text-right font-normal sm:table-cell">Average view duration</th>
                <th className="w-20 py-2 text-right font-normal">Views</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-t border-studio-border">
                  <td className="py-2">
                    <Link href={`/studio/video/${r.id}/analytics`} className="flex items-center gap-3 hover:underline">
                      <span className="w-4 text-muted">{i + 1}</span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.thumbnail} alt="" className="h-9 w-16 shrink-0 rounded object-cover" />
                      <span className="line-clamp-2">{r.title}</span>
                    </Link>
                  </td>
                  <td className="hidden py-2 text-right sm:table-cell">
                    {formatDuration(r.avgDuration)} ({r.duration ? Math.round((r.avgDuration / r.duration) * 100) : 0}%)
                  </td>
                  <td className="py-2 text-right">{r.views.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-6 text-center text-sm text-muted">No views in this period</p>
        )}
      </div>
    </Panel>
  );
}
