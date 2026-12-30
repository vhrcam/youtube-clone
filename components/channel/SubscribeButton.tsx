"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";
import { MenuDivider, MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { setNotify, subscribe, unsubscribe } from "@/lib/actions/subscriptions";
import type { Notify } from "@/lib/subscriptions";

const BELL: Record<Notify, IconName> = { all: "bellRing", personalized: "bell", none: "bellOff" };
const TOAST: Record<Notify, string> = {
  all: "You'll get all notifications",
  personalized: "You'll get occasional notifications",
  none: "You won't get notifications",
};
const PENDING = "yt:subscribe";

export default function SubscribeButton({
  channel,
  initial,
  signedIn = true,
  onChange,
  size = "md",
  up = false,
  ask = null,
  kids = false,
}: {
  channel: { id: string; name: string };
  initial: Notify | null;
  signedIn?: boolean;
  onChange?: (notify: Notify | null) => void;
  size?: "md" | "lg";
  up?: boolean;
  ask?: { avatar: string | null; detail: string } | null;
  kids?: boolean;
}) {
  const router = useRouter();
  const height = size === "lg" ? "h-10" : "h-9";
  const place = up ? "bottom-full mb-2" : size === "lg" ? "top-12" : "top-11";
  const [notify, setLocal] = useState<Notify | null>(initial);
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<HTMLElement | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [asking, setAsking] = useState(Boolean(ask) && !initial);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  const update = (value: Notify | null) => {
    setLocal(value);
    onChange?.(value);
    window.dispatchEvent(new CustomEvent("yt:subscription", { detail: { channelId: channel.id, notify: value } }));
  };

  const doSubscribe = async () => {
    update("personalized");
    await subscribe(channel.id);
    toast("Subscription added");
  };

  const added = useEffectEvent((value: Notify) => {
    update(value);
    toast("Subscription added");
  });

  useEffect(() => {
    const [id, at] = sessionStorage.getItem(PENDING)?.split(" ") ?? [];
    if (!signedIn || id !== channel.id) return;
    sessionStorage.removeItem(PENDING);
    if (!initial && Date.now() - Number(at) < 600_000) void subscribe(channel.id).then(added);
  }, [signedIn, channel.id, initial]);

  const stopAsking = () => {
    setAsking(false);
    window.history.replaceState(null, "", location.pathname);
  };
  useEscape(stopAsking, asking && ask != null);
  useEscape(() => setConfirm(false), confirm);

  const choose = async (value: Notify) => {
    close();
    update(value);
    await setNotify(channel.id, value);
    toast(TOAST[value]);
  };

  const doUnsubscribe = async () => {
    setConfirm(false);
    update(null);
    await unsubscribe(channel.id);
    toast("Subscription removed");
  };

  return (
    <div ref={ref} className="relative shrink-0">
      {notify ? (
        <button
          onClick={() => setOpen(!open)}
          aria-label={kids ? "Current setting is receive no notifications. Action is currently disabled." : `Subscribed to ${channel.name}. Change notification settings`}
          className={`flex ${height} items-center gap-1.5 rounded-full bg-chip pr-2.5 pl-3 text-sm font-medium hover:bg-chip-hover`}
        >
          <Icon name={kids ? "bellOff" : BELL[notify]} />
          Subscribed
          <Icon name="chevronDown" />
        </button>
      ) : (
        <button onClick={(e) => (signedIn ? doSubscribe() : setCard(card ? null : e.currentTarget))} className={`${height} rounded-full bg-cta px-4 text-sm font-medium text-cta-text hover:opacity-90`}>
          Subscribe
        </button>
      )}
      {card && (
        <SignInCard
          anchor={card}
          title="Want to subscribe to this channel?"
          text="Sign in to subscribe to this channel."
          onClose={() => setCard(null)}
          onSignIn={() => sessionStorage.setItem(PENDING, `${channel.id} ${Date.now()}`)}
        />
      )}
      {open && signedIn && notify && (
        <MenuPanel className={`left-0 w-max min-w-[200px] ${place}`}>
          {kids ? (
            <p aria-disabled className="flex h-10 items-center gap-4 px-4 text-sm text-muted opacity-60">
              <Icon name="bellOff" />
              Disabled
            </p>
          ) : (
            (["all", "personalized", "none"] as const).map((value) => (
              <MenuItem key={value} icon={<Icon name={BELL[value]} />} onClick={() => choose(value)}>
                <span className={notify === value ? "font-medium" : ""}>{value === "all" ? "All" : value === "personalized" ? "Personalized" : "None"}</span>
              </MenuItem>
            ))
          )}
          <MenuDivider />
          <MenuItem
            icon={<Icon name="personRemove" />}
            onClick={() => {
              close();
              setConfirm(true);
            }}
          >
            Unsubscribe
          </MenuItem>
        </MenuPanel>
      )}
      {asking && ask && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim" onClick={stopAsking}>
          <div role="dialog" aria-label="Confirm channel subscription" className="w-[400px] max-w-[calc(100vw-32px)] rounded-xl bg-menu p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl leading-7 font-bold">Confirm channel subscription</h2>
            <p className="mt-2 text-sm leading-5 text-muted">Are you sure you want to subscribe to <span translate="no">{channel.name}</span>?</p>
            <div className="mt-5 flex items-center gap-4">
              <Avatar src={ask.avatar} name={channel.name} size={56} />
              <div className="min-w-0">
                <p translate="no" className="truncate text-base font-medium">{channel.name}</p>
                <p className="truncate text-sm text-muted">{ask.detail}</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={stopAsking} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!signedIn) return router.push(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
                  stopAsking();
                  doSubscribe();
                }}
                className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-white hover:opacity-90 dark:text-[#0f0f0f]"
              >
                Subscribe
              </button>
            </div>
          </div>
        </div>
      )}
      {confirm && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim" onClick={() => setConfirm(false)}>
          <div role="dialog" className="w-[400px] max-w-[calc(100vw-32px)] rounded-xl bg-menu p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm leading-5">Unsubscribe from <span translate="no">{channel.name}</span>?</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirm(false)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
                Cancel
              </button>
              <button onClick={doUnsubscribe} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
                Unsubscribe
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
