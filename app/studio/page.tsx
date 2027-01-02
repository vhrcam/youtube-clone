import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import Strikes from "@/components/studio/copyright/Strikes";
import Actions from "@/components/studio/dashboard/Actions";
import Card, { compact, Counts, Row } from "@/components/studio/dashboard/Card";
import Ideas from "@/components/studio/dashboard/Ideas";
import LatestCard from "@/components/studio/dashboard/Latest";
import Subscribers from "@/components/studio/dashboard/Subscribers";
import WhatsNew from "@/components/studio/dashboard/WhatsNew";
import NoAccess from "@/components/studio/NoAccess";
import { secondary } from "@/components/studio/styles";
import UploadButton from "@/components/studio/UploadButton";
import { access } from "@/lib/access";
import { strikes } from "@/lib/copyright";
import { dashboard, type Trend } from "@/lib/dashboard";
import { formatAgo } from "@/lib/format";
import { revenueOf } from "@/lib/revenue";
import { can } from "@/lib/roles";
import { isPartner } from "@/lib/partner";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: { absolute: "Channel dashboard - YouTube Studio" } };

const MONTH = 28 * 86_400_000;
const heading = "text-base leading-[22px] font-medium";
const column = "flex min-w-0 flex-col gap-6";

async function Dashboard() {
  const [me, now] = await Promise.all([access("view"), requestTime()]);
  if (!me) return <NoAccess />;
  const { id, handle } = me.channel;
  const [d, partner, violations] = await Promise.all([dashboard(id, handle, me.ownerId, now), isPartner(id), strikes(id, now)]);
  const [revenue, earlier] = partner && can(me.role, "revenue") ? await Promise.all([revenueOf({ channelId: id }, now - MONTH, now), revenueOf({ channelId: id }, now - 2 * MONTH, now - MONTH)]) : [];
  const revenueTrend: Trend = !revenue || !earlier || Math.round(revenue.revenue) === Math.round(earlier.revenue) ? "same" : revenue.revenue > earlier.revenue ? "up" : "down";
  const { summary, achievement, post } = d;
  return (
    <div className="px-4 pt-6 pb-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[32px] leading-10 font-bold">Channel dashboard</h1>
        <Actions handle={handle} />
      </div>
      <div className="mt-6 grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <div className={column}>
          {violations.length > 0 && <Strikes strikes={violations} />}
          {d.latest ? (
            <LatestCard video={d.latest} />
          ) : (
            <Card title="Latest video performance">
              <div className="flex flex-col items-center gap-5 px-6 py-10 text-center text-sm text-muted">
                <p>Want to see metrics on your recent video? Upload and publish a video to get started.</p>
                <UploadButton />
              </div>
            </Card>
          )}
          {d.published.length > 0 && (
            <Card title="Published videos">
              <ul className="mt-3 space-y-5">
                {d.published.map((v) => (
                  <li key={v.id}>
                    <Link href={`/studio/video/${v.id}/edit`} className="group flex items-start gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={v.thumbnail} alt="" className={`h-8 w-14 shrink-0 rounded bg-black ${v.short ? "object-contain" : "object-cover"}`} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm leading-4 group-hover:underline">{v.title}</span>
                        <Counts counts={v.counts} size={14} className="mt-1 gap-6 text-xs" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/studio/content" className={`${secondary} mt-5`}>
                See all videos
              </Link>
            </Card>
          )}
          {post && (
            <Card title="Latest post">
              <Link href={`/@${handle}/posts`} className="mt-3 flex items-start gap-3">
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-3 text-sm leading-5">{post.text}</span>
                  <span className="mt-2 block text-xs text-muted">{formatAgo(post.at, now)}</span>
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {post.image && <img src={post.image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />}
              </Link>
              <dl className="mt-3">
                <Row label="Likes" value={compact(post.likes)} />
                <Row label="Comments" value={compact(post.comments)} />
              </dl>
              <Link href="/studio/content?tab=posts" className={`${secondary} mt-4`}>
                Go to posts
              </Link>
            </Card>
          )}
        </div>
        <div className={column}>
          <Card title="Channel insights">
            <p className="mt-2 text-sm">Current subscribers</p>
            <p className="mt-1 text-[32px] leading-10 font-bold">{d.subscribers.toLocaleString("en-US")}</p>
            {d.gained !== 0 && (
              <p className="mt-1.5 text-xs text-muted">
                <span className={d.gained > 0 ? "text-[#107516] dark:text-[#2ba640]" : ""}>{d.gained.toLocaleString("en-US", { signDisplay: "always" })}</span> in last 28 days
              </p>
            )}
            <div className="mt-5 border-t border-studio-border pt-3.5">
              <h3 className={heading}>Summary</h3>
              <p className="text-xs text-muted">Last 28 days</p>
              <dl className="mt-1.5">
                <Row label="Views" value={compact(summary.views)} trend={summary.viewsTrend} />
                <Row label="Watch time (hours)" value={compact(summary.hours)} trend={summary.hoursTrend} />
                {revenue && <Row label="Estimated revenue" value={formatMoney(revenue.revenue)} trend={revenueTrend} />}
              </dl>
            </div>
            <div className="mt-5 border-t border-studio-border pt-3.5">
              <h3 className={heading}>Top content</h3>
              <p className="text-xs text-muted">Last 48 hours · Views</p>
              <ul className="mt-2">
                {d.top.map((v) => (
                  <li key={v.id} className="flex h-7 items-center justify-between gap-2 text-sm">
                    <Link href={`/studio/video/${v.id}/analytics`} className="truncate hover:underline">
                      {v.title}
                    </Link>
                    {compact(v.views)}
                  </li>
                ))}
                {!d.top.length && <li className="py-1 text-sm text-muted">No views in the last 48 hours</li>}
              </ul>
            </div>
            <Link href="/studio/analytics" className={`${secondary} mt-4`}>
              Go to channel insights
            </Link>
          </Card>
          <Card title="Comments">
            {d.comments.length ? (
              <>
                <ul className="mt-1 divide-y divide-studio-border">
                  {d.comments.map((c) => (
                    <li key={c.id}>
                      <Link href={c.href} className="flex items-start gap-3 py-3">
                        <Avatar src={c.avatar} name={c.handle} size={24} />
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="flex items-center gap-1 text-muted">
                            <span className="truncate font-medium">@{c.handle}</span>
                            {c.verified && <Icon name="verified" size={14} className="shrink-0" />}
                            <span className="shrink-0"> • {formatAgo(c.at, now)}</span>
                          </span>
                          <span className="mt-1 line-clamp-3 leading-5">{c.text}</span>
                        </span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={c.thumbnail} alt="" className="h-9 w-16 shrink-0 rounded object-cover" />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href="/studio/comments" className={`${secondary} mt-3`}>
                  View more
                </Link>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">No new comments to respond to</p>
            )}
          </Card>
          <Subscribers list={d.recent} />
        </div>
        <div className={`${column} md:max-xl:col-span-2 md:max-xl:grid md:max-xl:grid-cols-2 md:max-xl:items-start`}>
          {d.notices.length > 0 && (
            <Card title="Important notifications">
              <ul className="mt-2 divide-y divide-studio-border">
                {d.notices.map((n) => (
                  <li key={n.id}>
                    <Link href={n.href} className="block py-3 text-sm leading-5 hover:underline">
                      {n.text}
                      <span className="mt-1 block text-xs text-muted">{formatAgo(n.at, now)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {achievement && (
            <Card title="New achievement">
              <p className="mt-3 text-[32px] leading-10 font-bold">{compact(achievement.count)}</p>
              <p className="mt-1 text-sm">
                Congratulations! Your channel reached {achievement.count.toLocaleString("en-US")} {achievement.unit}.
              </p>
            </Card>
          )}
          <Ideas channelId={id} ideas={can(me.role, "edit") ? d.ideas : []} />
          <WhatsNew />
        </div>
      </div>
    </div>
  );
}

export default function StudioDashboard() {
  return (
    <PageSuspense>
      <Dashboard />
    </PageSuspense>
  );
}
