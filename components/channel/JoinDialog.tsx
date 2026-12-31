"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { openCheckout } from "@/components/purchase/Checkout";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { changeLevel, joinChannel, membershipOffer, setAllowGifts } from "@/lib/actions/memberships";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/supers";

const IntroVideo = dynamic(() => import("./IntroVideo"), { loading: () => <div className="aspect-video w-full border-b border-divider bg-black" /> });

type Offer = NonNullable<Awaited<ReturnType<typeof membershipOffer>>>;

type Level = Offer["levels"][number];

export const openJoin = (channelId: string) => window.dispatchEvent(new CustomEvent<string>("yt:join", { detail: channelId }));

const watching = () => /^\/shorts\/([\w-]+)/.exec(location.pathname)?.[1] ?? new URLSearchParams(location.search).get("v") ?? undefined;

const CHECK = (
  <svg viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0 text-muted" fill="currentColor" aria-hidden>
    <path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
  </svg>
);

function Perks({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((p) => (
        <li key={p} className="flex gap-3 text-sm leading-5">
          {CHECK}
          {p}
        </li>
      ))}
    </ul>
  );
}

export default function JoinDialogHost() {
  const router = useRouter();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [joined, setJoined] = useState<{ level: string; trialEnds?: number } | null>(null);
  const [lower, setLower] = useState<Level | null>(null);

  useEffect(() => {
    const open = async (e: Event) => {
      const next = await membershipOffer((e as CustomEvent<string>).detail);
      if (!next) return toast("Memberships aren't available for this channel");
      setJoined(null);
      setLower(null);
      setOffer(next);
    };
    window.addEventListener("yt:join", open);
    return () => window.removeEventListener("yt:join", open);
  }, []);

  const close = () => !busy && setOffer(null);
  useEscape(close, offer != null);

  if (!offer) return null;

  const member = offer.member?.gifted ? null : offer.member;
  const at = offer.levels.findIndex((l) => l.id === member?.levelId);

  const join = async (level: Level) => {
    if (!offer.signedIn) {
      setOffer(null);
      return router.push(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
    }
    setBusy(level.id);
    const ok = await openCheckout({
      title: "Channel membership",
      detail: `${offer.channel.name} • ${level.name}`,
      price: level.price,
      recurring: "month",
      button: member ? "Upgrade" : "Join",
      credit: member?.credit,
      ...(offer.trialEnds ? { trial: "1-month", startsAt: formatDate(offer.trialEnds) } : {}),
    });
    const res = ok ? await (member ? changeLevel(offer.channel.id, level.id) : joinChannel(offer.channel.id, level.id, watching())) : null;
    setBusy(null);
    if (!res) return;
    if ("error" in res) return toast(res.error);
    setJoined(res);
  };

  const change = async (level: Level) => {
    setBusy(level.id);
    const res = await changeLevel(offer.channel.id, level.id);
    setBusy(null);
    if ("error" in res) return toast(res.error);
    setOffer(null);
    toast(level.id === member?.levelId ? `You'll stay at ${level.name}` : `Your level changes to ${level.name} on ${formatDate(res.from)}`);
  };

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={close}>
      <div role="dialog" aria-label={`Join ${offer.channel.name}`} className="flex max-h-[calc(100vh-32px)] w-[600px] max-w-full flex-col overflow-hidden rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
        {joined ? (
          <div className="flex flex-col items-center px-6 pt-10 pb-6 text-center">
            <Avatar src={offer.channel.avatar} name={offer.channel.name} size={72} />
            <h2 className="mt-5 text-2xl leading-8 font-semibold">Welcome to <span translate="no">{offer.channel.name}</span>!</h2>
            <p className="mt-2 text-sm text-muted">
              You&apos;re now a member at {joined.level}. Your perks are ready to use.
              {joined.trialEnds != null && ` Your free trial ends ${formatDate(joined.trialEnds)}.`}
            </p>
            <div className="w-full max-w-[420px] text-left">
              <Perks items={[...offer.basePerks, ...offer.levels.slice(0, offer.levels.findIndex((l) => l.name === joined.level) + 1).flatMap((l) => l.perks)]} />
            </div>
            <button onClick={() => setOffer(null)} className="mt-8 h-9 self-end rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
              Got it
            </button>
          </div>
        ) : lower ? (
          <div className="p-6">
            <h2 className="text-xl leading-7 font-semibold">Change to {lower.name}?</h2>
            <p className="mt-3 text-sm leading-5 text-muted">
              You&apos;ll keep {member!.level} until {formatDate(member!.until)}. After that, you&apos;ll get the perks of {lower.name} and pay {formatMoney(lower.price)}/month.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setLower(null)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
                Cancel
              </button>
              <button onClick={() => change(lower)} disabled={Boolean(busy)} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text disabled:opacity-60">
                Change level
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4 px-6 pt-6 pb-4">
              <Avatar src={offer.channel.avatar} name={offer.channel.name} size={48} />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl leading-7 font-semibold">{offer.member ? "Your membership" : "Join this channel"}</h2>
                <p className="text-sm text-muted">
                  {offer.member ? `${offer.channel.name} • ${offer.member.gifted ? "Gift membership" : offer.member.level}` : `Get access to membership perks from ${offer.channel.name}`}
                </p>
              </div>
              <button onClick={close} aria-label="Close" className="-mt-2 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto border-y border-divider">
              {offer.intro && <IntroVideo {...offer.intro} />}
              {offer.levels.map((level, i) => {
                const label = member?.next?.id === level.id ? `Starts ${formatDate(member.until)}` : i === at && !member?.next ? "Current level" : null;
                return (
                  <div key={level.id} className={`px-6 py-5 ${i ? "border-t border-divider" : ""}`}>
                    <div className="flex items-center gap-4">
                      {level.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={level.image} alt="" className="size-10 shrink-0 rounded-full object-cover" />
                      ) : (
                        <Avatar src={offer.channel.avatar} name={offer.channel.name} size={40} />
                      )}
                      <div className="min-w-0 flex-1">
                        <p translate="no" className="text-base font-medium">{level.name}</p>
                        <p className="text-sm text-muted">
                          {offer.trialEnds ? `1-month free trial, then ${formatMoney(level.price)}/month` : `${formatMoney(level.price)}/month`}
                        </p>
                      </div>
                      {offer.own ? null : label ? (
                        <span className="flex h-9 shrink-0 items-center rounded-full bg-chip px-4 text-sm font-medium">{label}</span>
                      ) : (
                        <button
                          onClick={() => (i > at ? join(level) : i === at ? change(level) : setLower(level))}
                          disabled={Boolean(busy)}
                          className="h-9 shrink-0 rounded-full bg-[#065fd4] px-4 text-sm font-medium text-white hover:bg-[#0556bf] disabled:opacity-60 dark:bg-[#3ea6ff] dark:text-[#0f0f0f]"
                        >
                          {!member ? "Join" : i === at ? "Keep level" : "Change level"}
                        </button>
                      )}
                    </div>
                    <Perks items={i ? ["All previous perks", ...level.perks] : [...offer.basePerks, ...level.perks]} />
                  </div>
                );
              })}
            </div>
            {offer.signedIn && !offer.own && (
              <div className="flex items-center gap-4 border-b border-divider px-6 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium">Allow gifts</p>
                  <p className="text-xs text-muted">Receive gift memberships from channels you&apos;re subscribed to</p>
                </div>
                <button
                  role="switch"
                  aria-checked={offer.allowGifts}
                  aria-label="Allow gifts"
                  onClick={async () => {
                    const on = !offer.allowGifts;
                    setOffer({ ...offer, allowGifts: on });
                    await setAllowGifts(on);
                    toast(on ? "You can now receive gift memberships" : "You won't receive gift memberships");
                  }}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${offer.allowGifts ? "bg-[#065fd4] dark:bg-[#3ea6ff]" : "bg-black/30 dark:bg-white/30"}`}
                >
                  <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${offer.allowGifts ? "left-[18px]" : "left-0.5"}`} />
                </button>
              </div>
            )}
            <div className="flex items-center gap-4 px-6 py-4 text-xs leading-[18px] text-muted">
              <p className="flex-1">Recurring payment. Cancel anytime. Creator may update perks. Restrictions apply.</p>
              {!offer.own && (
                <button onClick={() => openReport({ channelId: offer.channel.id, perks: true })} className="shrink-0 font-medium hover:text-text">
                  Report perks
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
