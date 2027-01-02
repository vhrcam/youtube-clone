import Link from "next/link";
import { Icon } from "@/components/icons";
import { trend } from "@/lib/insights";
import { type Metric, metricHref, type Period, periodPhrase, reportHref } from "@/lib/insightTypes";
import { cancelReasons, channelMembers, joinedOn, membershipsOpen } from "@/lib/memberships";
import { addUp, adTypes, earnings, levelIncome, membershipIncome, monthlyRevenue, revenueOf, salesByKind } from "@/lib/revenue";
import { topProducts } from "@/lib/shopping";
import { formatMoney } from "@/lib/supers";
import { thumbnailUrl } from "@/lib/videos";
import { Headline, Panel, Shares } from "../AnalyticsParts";
import MetricTabs from "../MetricTabs";
import { Table, VideoCell } from "./ContentCards";
import ContentPerformance, { type Earner, Earners } from "./ContentPerformance";

type Props = { channelId: string; entity?: string; period: Period; now: number; name?: string; base: string; source?: unknown; short?: boolean };
type Row = { label: React.ReactNode; amount: number; href?: string };

const FORMATS = [["video", "Videos"], ["short", "Shorts"], ["live", "Live"]] as const;
const SOURCES = { watch: "Watch Page ads", shorts: "Shorts Feed ads", memberships: "Memberships", supers: "Supers" };
const AD_TYPES: Record<string, string> = { skippable: "Skippable video ads", fixed: "Non-skippable video ads", bumper: "Bumper ads" };
const SUPERS = { super_chat: "Super Chat", super_sticker: "Super Stickers", super_thanks: "Super Thanks" };

const query = ({ entity = "channel", period }: Props) => ({ entity, period: period.period });
const scopeOf = ({ channelId, entity }: Props) => ({ channelId, entity });
const counted = (rows: { label: string; count: number; amount: number }[]) => rows.map((r) => ({ label: `${r.label} (${r.count.toLocaleString("en-US")})`, amount: r.amount }));
const grouped = <T extends { amount: number; count: number }>(rows: T[], labels: Record<string, string>, key: (r: T) => string) =>
  Object.entries(labels).map(([id, label]) => rows.filter((r) => key(r) === id).reduce((sum, r) => ({ label, count: sum.count + r.count, amount: sum.amount + r.amount }), { label, count: 0, amount: 0 }));

function Amounts({ title, note, rows, more }: { title: string; note: string; rows: Row[]; more?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <Panel title={title} more={more}>
      <p className="px-6 pb-1 text-xs text-muted">{note} · Estimated</p>
      <ul className="px-3 pb-4">
        {rows.map((r, i) => {
          const row = (
            <>
              <span className="flex items-center justify-between gap-4 text-sm">
                <span>{r.label}</span>
                <span className="flex items-center gap-1">
                  {formatMoney(r.amount)}
                  {r.href && <Icon name="chevronRight" size={18} className="-mr-1 text-muted" />}
                </span>
              </span>
              <span className="mt-2 block h-1 rounded-full bg-black/10 dark:bg-white/15">
                <span className="block h-1 rounded-full bg-[#2ba640]" style={{ width: `${(r.amount / max) * 100}%` }} />
              </span>
            </>
          );
          return (
            <li key={i}>
              {r.href ? (
                <Link href={r.href} className="block rounded-lg px-3 py-3 hover:bg-hover">
                  {row}
                </Link>
              ) : (
                <div className="px-3 py-3">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

const earner = (v: Awaited<ReturnType<typeof earnings>>[number], amount = v.revenue): Earner => ({
  id: v.id,
  title: v.title,
  thumbnail: thumbnailUrl(v.id, v.version, "mqdefault"),
  short: v.type === "short",
  views: v.views,
  rpm: v.rpm,
  revenue: amount,
});
const best = (rows: Earner[]) => rows.filter((r) => Math.round(r.revenue)).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

const Layout = ({ children, side }: { children: React.ReactNode; side: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
    <div className="min-w-0 space-y-6">{children}</div>
    <div className="space-y-6">{side}</div>
  </div>
);

async function Chart({ props, metrics }: { props: Props; metrics: Metric[] }) {
  const { metrics: list, labels, tips } = await trend(props.channelId, query(props), metrics, props.now);
  return (
    <Panel>
      <MetricTabs metrics={list} labels={labels} tips={tips} more={{ ...query(props), by: "date", sort: "name", columns: metrics }} />
    </Panel>
  );
}

async function Top({ props, of }: { props: Props; of: (v: Awaited<ReturnType<typeof earnings>>[number]) => number }) {
  const rows = best((await earnings(scopeOf(props), props.period.from, props.period.to)).map((v) => earner(v, of(v))));
  return (
    <Panel title="Top-earning content">
      <Earners rows={rows} />
    </Panel>
  );
}

async function Ads({ props, shorts }: { props: Props; shorts: boolean }) {
  const { from, to, text } = props.period;
  const scope = scopeOf(props);
  const [m, served] = await Promise.all([revenueOf(scope, from, to), shorts ? [] : adTypes(scope, from, to)]);
  const types = Object.entries(AD_TYPES).map(([type, label]) => ({ label, amount: addUp(served.filter((r) => r.type === type)).watch }));
  const name = shorts ? "Shorts Feed" : "Watch Page";
  return (
    <Layout
      side={
        <>
          {!shorts && <Amounts title="Earnings by ad type" note={text} rows={types.filter((t) => t.amount)} more={reportHref({ ...query(props), by: "adType" })} />}
          <Amounts
            title={`${name} ad revenue`}
            note={text}
            rows={[
              { label: "Ads", amount: shorts ? m.shorts : m.watch },
              { label: "YouTube Premium", amount: shorts ? m.shortsPremium : m.watchPremium },
            ]}
          />
        </>
      }
    >
      <Chart props={props} metrics={shorts ? ["shortsAds"] : ["watchAds", "playbackCpm", "playbacks"]} />
      {!props.entity?.startsWith("video:") && <Top props={props} of={(v) => (shorts ? v.shorts + v.shortsPremium : v.watch + v.watchPremium)} />}
    </Layout>
  );
}

async function Supers(props: Props) {
  const sold = await salesByKind(scopeOf(props), props.period.from, props.period.to);
  return (
    <Layout side={<Amounts title="How Supers make money" note={props.period.text} rows={counted(grouped(sold, SUPERS, (r) => r.kind))} more={reportHref({ ...query(props), by: "transaction" })} />}>
      <Chart props={props} metrics={["supers", "transactions"]} />
      {!props.entity?.startsWith("video:") && <Top props={props} of={(v) => v.supers} />}
    </Layout>
  );
}

async function Memberships(props: Props) {
  const { channelId, period: { from, to, text } } = props;
  const [open, levels, income, members, joined, reasons] = await Promise.all([
    membershipsOpen(channelId),
    levelIncome(channelId, from, to),
    membershipIncome(channelId, from, to),
    channelMembers(channelId),
    joinedOn(channelId, from, to),
    cancelReasons(channelId, from, to),
  ]);
  const gifted = members.filter((m) => m.gifted).length;
  const answers = reasons.reduce((n, r) => n + r.count, 0);
  return (
    <Layout
      side={
        <>
          <Amounts title="Membership levels" note={text} rows={counted(levels)} />
          <Amounts title="Transactions revenue" note={text} rows={counted(income)} />
          <Shares
            title="Total members"
            empty="No members yet"
            rows={
              members.length
                ? [
                    { label: `Recurring memberships (${members.length - gifted})`, share: 1 - gifted / members.length },
                    { label: `Gifted memberships (${gifted})`, share: gifted / members.length },
                  ]
                : []
            }
          />
        </>
      }
    >
      <Chart props={props} metrics={["memberRevenue", ...(open ? (["members", "active"] as const) : [])]} />
      <Panel title="Where members join from">
        {joined.length ? (
          <Table name="Content" cell={(r) => <VideoCell {...r} />} columns={[["Members gained", (r) => r.joins.toLocaleString("en-US")]]} rows={joined} />
        ) : (
          <p className="px-6 pt-6 pb-10 text-center text-sm text-muted">Nobody joined from your content in this period</p>
        )}
      </Panel>
      <Shares title="Reason for membership cancellation" empty="Not enough answers to show this report" rows={reasons.map((r) => ({ label: `${r.reason} (${r.count})`, share: r.count / answers }))} />
    </Layout>
  );
}

const PAGES = { watch: (p: Props) => <Ads props={p} shorts={false} />, shorts: (p: Props) => <Ads props={p} shorts />, memberships: (p: Props) => <Memberships {...p} />, supers: (p: Props) => <Supers {...p} /> };

async function Everything(props: Props) {
  const { channelId, now, name = "channel", base, short, period, entity = "channel" } = props;
  const scope = scopeOf(props);
  const whole = entity === "channel";
  const [m, months, content, products] = await Promise.all([
    revenueOf(scope, period.from, period.to),
    monthlyRevenue(scope, now),
    entity.startsWith("video:") ? [] : earnings(scope, period.from, period.to),
    topProducts(scope, period.from, period.to),
  ]);
  const formats = FORMATS.flatMap(([type, label]) => {
    const list = content.filter((v) => v.type === type);
    const [revenue, paying] = [list.reduce((n, v) => n + v.revenue, 0), list.reduce((n, v) => n + v.paying, 0)];
    return list.length ? [{ type, label, revenue, rpm: paying ? (revenue / paying) * 1000 : 0, top: best(list.map((v) => earner(v))) }] : [];
  });
  const sources = [
    ...(short ? [] : [["watch", m.watch + m.watchPremium] as const]),
    ...(short === false ? [] : [["shorts", m.shorts + m.shortsPremium] as const]),
    ...(whole ? [["memberships", m.members] as const] : []),
    ["supers", m.supers] as const,
  ].sort((a, b) => b[1] - a[1]);
  const earning = <Amounts title="How you make money" note={period.text} rows={sources.map(([key, amount]) => ({ label: SOURCES[key], amount, href: `${base}&source=${key}` }))} more={reportHref({ ...query(props), by: "money" })} />;
  return (
    <>
      <Headline title={`Your ${name} earned ${formatMoney(m.revenue)} ${periodPhrase(period.period)}`} />
      <Layout
        side={
          <>
            <Amounts
              title="How much you're earning"
              note="Monthly"
              rows={months.map((x) => ({
                label: (
                  <>
                    {x.label} {x.ongoing && <span className="text-muted">(ongoing)</span>}
                  </>
                ),
                amount: x.amount,
              }))}
            />
            {formats.length > 0 && earning}
          </>
        }
      >
        <Chart props={{ ...props, channelId }} metrics={["revenue", "rpm", ...(short ? [] : (["cpm"] as const)), ...(whole && m.members + m.supers ? (["sold"] as const) : [])]} />
        {formats.length ? <ContentPerformance formats={formats} more={reportHref({ ...query(props), metric: "revenue", sort: "revenue", columns: ["views", "rpm", "revenue"] })} /> : earning}
        {products.length > 0 && (
          <Panel title="Top products" more={metricHref("productClicks", query(props))}>
            <Table
              name="Product"
              cell={(p) => (
                <span className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image && <img src={p.image} alt="" className="size-10 shrink-0 rounded bg-white object-cover" />}
                  <span className="line-clamp-2">{p.title}</span>
                </span>
              )}
              columns={[["Product clicks", (p) => p.clicks.toLocaleString("en-US")]]}
              rows={products}
            />
          </Panel>
        )}
      </Layout>
    </>
  );
}

export default function Revenue(props: Props) {
  const source = Object.keys(SOURCES).find((s) => s === props.source) as keyof typeof SOURCES | undefined;
  if (!source || (source === "memberships" && (props.entity ?? "channel") !== "channel")) return <Everything {...props} />;
  return (
    <>
      <div className="mt-4 mb-6 flex items-center gap-2">
        <Link href={props.base} aria-label="Back to Revenue" className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="back" />
        </Link>
        <h2 className="text-2xl leading-8 font-bold">{SOURCES[source]}</h2>
      </div>
      {PAGES[source](props)}
    </>
  );
}
