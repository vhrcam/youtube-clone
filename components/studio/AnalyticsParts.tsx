import Link from "next/link";
import { formatDuration } from "@/lib/format";
import TrendChart from "./TrendChart";

export function Panel({ title, children, more }: { title?: React.ReactNode; children: React.ReactNode; more?: string }) {
  return (
    <section className="flex flex-col rounded-lg border border-studio-border bg-studio-card">
      {title && <h3 className="px-6 pt-5 pb-2 text-[17px] font-medium">{title}</h3>}
      {children}
      {more && (
        <Link href={more} className="mt-auto mb-4 ml-4 self-start rounded-full px-3 py-1.5 text-sm font-medium text-blue hover:bg-blue-hover">
          See more
        </Link>
      )}
    </section>
  );
}

function BarChart({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 120 / values.length;
  return (
    <svg viewBox="0 0 120 40" className="h-16 w-full" preserveAspectRatio="none" role="img" aria-label="Views, last 48 hours">
      {values.map((v, i) => (
        <rect key={i} x={i * w + 0.2} y={40 - (v / max) * 40} width={Math.max(0.3, w - 0.4)} height={(v / max) * 40} fill="var(--viz-1)" />
      ))}
    </svg>
  );
}

export function Realtime({ subscribers, hours, more }: { subscribers: number | null; hours: number[]; more?: string }) {
  const total = hours.reduce((a, b) => a + b, 0);
  return (
    <Panel title="Realtime" more={more}>
      <div className="px-6 pb-5">
        <p className="flex items-center gap-2 text-xs text-muted">
          <span className="size-2 animate-pulse rounded-full bg-[var(--viz-1)]" />
          Updating live
        </p>
        {subscribers != null && (
          <div className="mt-4 border-b border-studio-border pb-4">
            <p className="text-[28px] leading-tight">{subscribers.toLocaleString("en-US")}</p>
            <p className="text-[13px] text-muted">Subscribers</p>
          </div>
        )}
        <div className="mt-4">
          <p className="text-[28px] leading-tight">{total.toLocaleString("en-US")}</p>
          <p className="text-[13px] text-muted">Views · Last 48 hours</p>
          <div className="mt-3">
            <BarChart values={hours} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>-48h</span>
            <span>Now</span>
          </div>
        </div>
      </div>
    </Panel>
  );
}

export function Shares({ title, rows, empty = "Not enough views to show this report", more }: { title: string; rows: { label: string; share: number }[]; empty?: string; more?: string }) {
  return (
    <Panel title={title} more={more}>
      <div className="px-6 pb-5">
        {rows.length ? (
          rows.map((r) => (
            <div key={r.label} className="py-2 text-[13px]">
              <div className="flex justify-between">
                <span>{r.label}</span>
                <span>{(r.share * 100).toFixed(1)}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-studio-bg">
                <div className="h-full rounded-full bg-[var(--viz-1)]" style={{ width: `${r.share * 100}%` }} />
              </div>
            </div>
          ))
        ) : (
          <p className="py-6 text-center text-[13px] text-muted">{empty}</p>
        )}
      </div>
    </Panel>
  );
}

export function Retention({ curve, duration, average, more }: { curve: number[] | null; duration: number; average: number; more?: string }) {
  return (
    <Panel title="Audience retention" more={more}>
      <div className="px-6 pb-5">
        <p className="text-[13px] text-muted">
          Average view duration <span className="text-text">{formatDuration(average)}</span>
          {duration > 0 && ` (${Math.round((average / duration) * 100)}%)`}
        </p>
        {curve ? (
          <div className="mt-4">
            <TrendChart name="Still watching" values={curve.map((n) => n * 100)} labels={curve.map((_, i) => formatDuration((i / 99) * duration))} unit="%" cap={100} />
          </div>
        ) : (
          <p className="py-10 text-center text-[13px] text-muted">Not enough views to show audience retention yet</p>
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
              <div className="mx-auto rounded bg-[color-mix(in_srgb,var(--viz-1)_15%,transparent)] px-2 py-3" style={{ width: s.width }}>
                <p className="text-[13px] text-muted">{s.label}</p>
                <p className="text-xl font-medium">{s.value}</p>
              </div>
              {s.detail && <p className="py-2 text-[13px]">{s.detail}</p>}
            </div>
          ))}
        </div>
      ) : (
        <p className="px-6 pt-4 pb-10 text-center text-[13px] text-muted">No impressions in this period</p>
      )}
    </Panel>
  );
}

export function TopContent({ rows, more }: { more?: string; rows: { id: string; title: string; thumbnail: string; views: number; avgDuration: number; duration: number }[] }) {
  return (
    <Panel title="Your top content in this period" more={more}>
      <div className="px-6 pb-5">
        {rows.length ? (
          <table className="w-full text-[13px]">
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
                      <img src={r.thumbnail} alt="" className="h-9 w-16 shrink-0 rounded-sm object-cover" />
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
          <p className="py-6 text-center text-[13px] text-muted">No views in this period</p>
        )}
      </div>
    </Panel>
  );
}
