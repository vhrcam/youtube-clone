"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { openCheckout } from "@/components/purchase/Checkout";
import { toast } from "@/components/Toast";
import { loadPromotionDays, promote, savePromotion } from "@/lib/actions/promotions";
import { AGES, CTAS, GENDERS, type Goal, GOALS, HEADLINE_MAX, TEXT_MAX } from "@/lib/adTypes";
import { CATEGORIES } from "@/lib/categories";
import { formatCount, formatDate, formatDuration } from "@/lib/format";
import type { PromotableVideo, Promotion, PromotionInput } from "@/lib/promotions";
import { regionsByName } from "@/lib/regions";
import { formatMoney } from "@/lib/supers";
import { Box } from "./DetailsForm";
import MetricTabs from "./MetricTabs";
import { AdPreview, MultiPick } from "./PromotionParts";

const DAY = 86_400_000;
const BUDGETS = [10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000].map((d) => d * 100);
const COUNTRIES = regionsByName().map((r) => ({ value: r.code, label: r.name }));

function clip(text: string, max: number) {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)).replace(/[\s,;:|–-]+$/, "");
}
const headlineFor = (v: PromotableVideo) => clip(v.title, HEADLINE_MAX);
const textFor = (v: PromotableVideo) => clip(v.description.split("\n").find((l) => l.trim()) ?? "", TEXT_MAX);
const dayInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const endOfDay = (value: string) => new Date(`${value}T23:59:59`).getTime();

type Days = NonNullable<Awaited<ReturnType<typeof loadPromotionDays>>>;

function Results({ promotion }: { promotion: Promotion }) {
  const [days, setDays] = useState<Days | null>(null);
  useEffect(() => {
    loadPromotionDays(promotion.id).then(setDays);
  }, [promotion.id]);
  const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const facts: [string, string][] = [
    ["Subscribers", formatCount(promotion.subscribers)],
    ["Engagement", formatCount(promotion.engagement)],
    ...(promotion.goal === "visits" ? [["Website visits", formatCount(promotion.visits)] as [string, string]] : []),
    ...(promotion.goal === "growth" ? [["Follow-on views", formatCount(promotion.followOn)] as [string, string]] : []),
  ];
  return (
    <section className="rounded-lg border border-studio-border">
      {days ? (
        <MetricTabs
          labels={days.labels.map((ms) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" }))}
          metrics={[
            { key: "views", label: "Views", total: formatCount(total(days.views)), change: null, values: days.views },
            { key: "impressions", label: "Impressions", total: formatCount(total(days.impressions)), change: null, values: days.impressions },
            { key: "cost", label: "Cost", total: formatMoney(promotion.spent), change: null, values: days.cost },
          ]}
        />
      ) : (
        <div className="h-[300px]" />
      )}
      <dl className="flex flex-wrap gap-x-10 gap-y-3 border-t border-studio-border px-5 py-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-[17px]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function PromoteDialog({
  videos,
  channel,
  costs,
  now,
  from,
  editing,
  videoId,
  onClose,
}: {
  videos: PromotableVideo[];
  channel: { name: string; avatar: string | null };
  costs: Record<Goal, number>;
  now: number;
  from?: Promotion;
  editing?: boolean;
  videoId?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const start = videos.find((v) => v.id === (from?.videoId ?? videoId)) ?? videos[0];
  const [input, setInput] = useState<PromotionInput>({
    goal: from?.goal ?? "growth",
    videoId: start.id,
    headline: from?.headline ?? headlineFor(start),
    text: from?.text ?? textFor(start),
    url: from?.url ?? "",
    cta: from?.cta ?? CTAS[0],
    countries: from?.countries ?? [],
    ages: from?.ages ?? [],
    genders: from?.genders ?? [],
    interests: from?.interests ?? [],
    budget: from?.budget ?? 5000,
    endsAt: editing && from ? from.endsAt : endOfDay(dayInput(now + 14 * DAY)),
  });
  const [step, setStep] = useState<"goal" | "setup">(from ? "setup" : "goal");
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();
  const set = <K extends keyof PromotionInput>(key: K, value: PromotionInput[K]) => setInput((i) => ({ ...i, [key]: value }));
  const video = videos.find((v) => v.id === input.videoId) ?? start;
  const ended = editing && from?.status === "ended";
  const days = Math.max(1, Math.round((input.endsAt - (editing && from ? from.startsAt : now)) / DAY));
  const expected = input.budget / costs[input.goal];
  const steps = editing && from ? BUDGETS.filter((b) => b >= from.budget) : BUDGETS;
  const budgets = steps.includes(input.budget) ? steps : [input.budget, ...steps].sort((a, b) => a - b);

  const submit = async () => {
    setError(null);
    if (!input.headline.trim()) return setError("Your promotion needs a headline");
    if (input.goal === "visits" && !URL.canParse(input.url.trim())) return setError("Enter a website address, like https://example.com");
    const price = editing && from ? input.budget - from.budget : input.budget;
    if (price > 0 && !(await openCheckout({ title: editing ? "Budget increase" : "Promotion", detail: input.headline, price, button: "Pay" }))) return;
    run(async () => {
      const result = editing && from ? await savePromotion(from.id, input) : await promote(input);
      if (result.error) return setError(result.error);
      toast(editing ? "Promotion saved" : "Your promotion is live");
      onClose();
      router.refresh();
    });
  };

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={editing ? "Promotion details" : "New promotion"} className={`flex max-h-full flex-col rounded-lg bg-studio-card shadow-xl ${step === "goal" ? "w-[min(760px,100%)]" : "h-[840px] w-[min(1080px,100%)]"}`}>
        <div className="flex items-center justify-between border-b border-studio-border py-3 pr-3 pl-6">
          <h2 className="truncate text-xl font-medium">{editing ? from?.headline : "New promotion"}</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>

        {step === "goal" ? (
          <div className="overflow-y-auto px-6 py-6">
            <h3 className="text-[17px] font-medium">What&apos;s your goal?</h3>
            <p className="mt-1 text-[13px] text-muted">We&apos;ll show your promotion to the people most likely to help you reach it.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {(Object.keys(GOALS) as Goal[]).map((goal) => (
                <button
                  key={goal}
                  onClick={() => {
                    set("goal", goal);
                    setStep("setup");
                  }}
                  className="flex flex-col items-start rounded-lg border border-studio-border p-5 text-left hover:border-blue hover:bg-blue/5"
                >
                  <span className="flex size-11 items-center justify-center rounded-full bg-blue/10 text-blue">
                    <Icon name={GOALS[goal].icon} />
                  </span>
                  <span className="mt-4 text-[15px] font-medium">{GOALS[goal].label}</span>
                  <span className="mt-1 text-[13px] text-muted">{GOALS[goal].text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
            <div className="min-w-0 flex-1 space-y-8 px-6 py-6 lg:overflow-y-auto">
              {editing && from && <Results promotion={from} />}
              <fieldset disabled={ended} className="space-y-8">
                {!editing && (
                  <section>
                    <h3 className="text-[15px] font-medium">Goal</h3>
                    <button type="button" onClick={() => setStep("goal")} className="mt-3 flex w-full items-center gap-4 rounded border border-studio-border px-3 py-3 text-left hover:bg-hover">
                      <Icon name={GOALS[input.goal].icon} className="text-muted" />
                      <span className="flex-1 text-[15px]">{GOALS[input.goal].label}</span>
                      <span className="text-sm font-medium text-blue">Change</span>
                    </button>
                  </section>
                )}
                <section>
                  <h3 className="text-[15px] font-medium">Ad</h3>
                  <div className="mt-3 flex items-center gap-4 rounded border border-studio-border p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={video.thumbnail} alt="" className="h-[54px] w-24 rounded bg-black object-cover" />
                    <span className="line-clamp-2 min-w-0 flex-1 text-[15px]">{video.title}</span>
                    {!editing && videos.length > 1 && (
                      <button type="button" onClick={() => setPicking(!picking)} className="shrink-0 text-sm font-medium text-blue">
                        {picking ? "Done" : "Change video"}
                      </button>
                    )}
                  </div>
                  {picking && (
                    <div className="mt-2 grid max-h-[260px] grid-cols-2 gap-3 overflow-y-auto rounded border border-studio-border p-3 sm:grid-cols-3">
                      {videos.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setInput((i) => ({ ...i, videoId: v.id, headline: headlineFor(v), text: textFor(v) }));
                            setPicking(false);
                          }}
                          className={`rounded text-left ${v.id === input.videoId ? "outline-2 outline-offset-2 outline-blue" : ""}`}
                        >
                          <span className="relative block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={v.thumbnail} alt="" className="aspect-video w-full rounded bg-black object-cover" />
                            <span className="absolute right-1 bottom-1 rounded-sm bg-black/80 px-1 text-xs text-white">{v.isShort ? "Short" : formatDuration(v.duration)}</span>
                          </span>
                          <span className="mt-1 line-clamp-2 text-[13px]">{v.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 space-y-4">
                    <Box label="Headline (required)" count={input.headline.length} max={HEADLINE_MAX}>
                      <input value={input.headline} maxLength={HEADLINE_MAX} onChange={(e) => set("headline", e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
                    </Box>
                    <Box label="Description" count={input.text.length} max={TEXT_MAX}>
                      <textarea value={input.text} rows={2} maxLength={TEXT_MAX} onChange={(e) => set("text", e.target.value.replace(/\n/g, " "))} className="mt-1 w-full resize-none bg-transparent text-[15px] outline-none" />
                    </Box>
                    {input.goal === "visits" && (
                      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                        <Box label="Website (required)">
                          <input type="url" value={input.url} placeholder="https://" onChange={(e) => set("url", e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
                        </Box>
                        <Box label="Button">
                          <select value={input.cta} onChange={(e) => set("cta", e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none">
                            {CTAS.map((c) => (
                              <option key={c} className="bg-studio-card">
                                {c}
                              </option>
                            ))}
                          </select>
                        </Box>
                      </div>
                    )}
                  </div>
                </section>
                <section>
                  <h3 className="text-[15px] font-medium">Audience</h3>
                  <p className="mt-1 text-[13px] text-muted">Choose who sees your promotion, or leave it open to reach the most people.</p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <MultiPick label="Locations" all="All countries and regions" options={COUNTRIES} value={input.countries} onChange={(v) => set("countries", v)} />
                    <MultiPick label="Interests" all="All interests" options={CATEGORIES.map((c) => ({ value: c, label: c }))} value={input.interests} onChange={(v) => set("interests", v)} />
                    <MultiPick label="Age" all="All ages" options={AGES.map((a) => ({ value: a, label: a }))} value={input.ages} onChange={(v) => set("ages", v)} />
                    <MultiPick label="Gender" all="All genders" options={GENDERS.map(([value, label]) => ({ value, label }))} value={input.genders} onChange={(v) => set("genders", v)} />
                  </div>
                </section>
                <section>
                  <h3 className="text-[15px] font-medium">Budget</h3>
                  <p className="mt-1 text-[13px] text-muted">The most you&apos;ll spend over the whole promotion. Anything left when it ends is refunded.</p>
                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-[28px] leading-none">{formatMoney(input.budget)}</span>
                    <span className="text-[13px] text-muted">about {formatMoney(Math.round(input.budget / days))} a day</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Total budget"
                    min={0}
                    max={budgets.length - 1}
                    value={budgets.indexOf(input.budget)}
                    onChange={(e) => set("budget", budgets[Number(e.target.value)])}
                    className="mt-3 w-full accent-blue"
                  />
                  <div className="mt-4 max-w-[240px]">
                    <Box label="End date">
                      <input type="date" value={dayInput(input.endsAt)} min={dayInput(now + DAY)} max={dayInput(now + 365 * DAY)} onChange={(e) => e.target.value && set("endsAt", endOfDay(e.target.value))} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
                    </Box>
                  </div>
                </section>
              </fieldset>
            </div>
            <aside className="shrink-0 space-y-6 border-t border-studio-border bg-studio-bg px-6 py-6 lg:w-[380px] lg:overflow-y-auto lg:border-t-0 lg:border-l">
              <AdPreview video={video} channel={channel} goal={input.goal} headline={input.headline} text={input.text} url={input.url} cta={input.cta} />
              {!ended && (
                <section className="border-t border-studio-border pt-5">
                  <h3 className="text-[15px] font-medium">Estimated results</h3>
                  <p className="mt-2 text-[22px]">
                    {formatCount(Math.round(expected * 0.7))} – {formatCount(Math.round(expected * 1.4))} {input.goal === "visits" ? "views and visits" : "views"}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    Based on what similar promotions cost over the last 28 days. Runs until {formatDate(input.endsAt)}.
                  </p>
                </section>
              )}
            </aside>
          </div>
        )}

        {step === "setup" && (
          <div className="flex items-center gap-4 border-t border-studio-border px-6 py-3">
            <p className="min-w-0 flex-1 text-[13px] text-[#cc0000] dark:text-[#ff4e45]">{error}</p>
            <button onClick={onClose} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
              {ended ? "Close" : "Cancel"}
            </button>
            {!ended && (
              <button onClick={submit} disabled={pending} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:opacity-50 dark:text-[#0f0f0f]">
                {editing ? "Save" : "Promote"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
