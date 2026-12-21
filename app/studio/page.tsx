import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import NoChannel from "@/components/studio/NoChannel";
import UploadButton from "@/components/studio/UploadButton";
import { run } from "@/lib/db";
import { formatAgo } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { channelRevenue } from "@/lib/purchases";
import { viewer } from "@/lib/session";
import { channelSummary } from "@/lib/studio";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: { absolute: "Channel dashboard - YouTube Studio" } };

function Card({ title, children, footer }: { title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-lg border border-studio-border bg-studio-card">
      <h2 className="px-6 pt-5 pb-3 text-xl font-medium">{title}</h2>
      <div className="flex-1 px-6 pb-4">{children}</div>
      {footer && <div className="px-6 pb-5">{footer}</div>}
    </section>
  );
}

const footerLink = "inline-flex h-9 items-center rounded-sm px-2 -ml-2 text-sm font-medium text-blue uppercase hover:bg-blue-hover";

async function Dashboard() {
  const [me, now] = await Promise.all([viewer(), requestTime()]);
  if (!me?.channel) return <NoChannel />;
  const [s, partner] = await Promise.all([channelSummary(me.channel.id, now), run("select partner from channels where id = ?", [me.channel.id]).then((r) => r.rows[0]?.partner === "partner")]);
  const revenue = partner ? await channelRevenue(me.channel.id, now - 28 * 86_400_000, now) : null;
  return (
    <div className="px-8 pt-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[25px] font-medium">Channel dashboard</h1>
        <UploadButton icon />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Latest video performance" footer={s.latest && <Link href={`/studio/video/${s.latest.id}/analytics`} className={footerLink}>Go to video analytics</Link>}>
          {s.latest ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.latest.thumbnail} alt="" className="aspect-video w-full rounded object-cover" />
              <p className="mt-3 line-clamp-2 text-[15px]">{s.latest.title}</p>
              <p className="mt-1 text-xs text-muted">Published {formatAgo(s.latest.publishedAt, now)}</p>
              <dl className="mt-3 divide-y divide-studio-border text-[13px]">
                {[
                  ["Views", s.latest.views],
                  ["Likes", s.latest.likes],
                  ["Comments", s.latest.comments],
                ].map(([label, n]) => (
                  <div key={label} className="flex justify-between py-2">
                    <dt>{label}</dt>
                    <dd>{Number(n).toLocaleString("en-US")}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-[13px] text-muted">Want to see metrics on your recent video? Upload and publish a video to get started.</p>
              <div className="mt-4">
                <UploadButton />
              </div>
            </div>
          )}
        </Card>
        <Card title="Channel analytics" footer={<Link href="/studio/analytics" className={footerLink}>Go to channel analytics</Link>}>
          <p className="text-[13px] text-muted">Current subscribers</p>
          <p className="text-[34px] leading-tight">{s.subscribers.toLocaleString("en-US")}</p>
          <div className="mt-4 border-t border-studio-border pt-4">
            <p className="text-[15px] font-medium">Summary</p>
            <p className="text-xs text-muted">Last 28 days</p>
            <dl className="mt-2 text-[13px]">
              <div className="flex justify-between py-1.5">
                <dt>Views</dt>
                <dd>{s.views28.toLocaleString("en-US")}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt>Watch time (hours)</dt>
                <dd>{s.watchHours28.toFixed(1)}</dd>
              </div>
              {revenue && (
                <div className="flex justify-between py-1.5">
                  <dt>Estimated revenue</dt>
                  <dd>{formatMoney(revenue.total)}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="mt-2 border-t border-studio-border pt-4">
            <p className="text-[15px] font-medium">Top videos</p>
            <p className="text-xs text-muted">Last 48 hours · Views</p>
            {s.top48.length ? (
              s.top48.map((v) => (
                <div key={v.id} className="flex justify-between gap-4 py-1.5 text-[13px]">
                  <Link href={`/studio/video/${v.id}/analytics`} className="truncate hover:underline">
                    {v.title}
                  </Link>
                  <span>{v.views}</span>
                </div>
              ))
            ) : (
              <p className="py-2 text-[13px] text-muted">No views in the last 48 hours</p>
            )}
          </div>
        </Card>
        <Card title="Latest comments" footer={<Link href="/studio/comments" className={footerLink}>View more</Link>}>
          <p className="text-xs text-muted">Channel comments I haven&apos;t responded to</p>
          {s.comments.length ? (
            s.comments.map((c) => (
              <div key={c.id} className="flex gap-3 border-b border-studio-border py-3 last:border-0">
                <Avatar src={mediaUrl(c.avatar)} name={c.author} size={32} />
                <div className="min-w-0 flex-1 text-[13px]">
                  <p className="text-xs text-muted">
                    {c.author} · {formatAgo(c.at, now)}
                  </p>
                  <p className="line-clamp-2">{c.text}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center py-8 text-center text-[13px] text-muted">
              <Icon name="comment" size={48} />
              <p className="mt-2">No comments yet</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function StudioDashboard() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}
