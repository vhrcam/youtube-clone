"use client";

import { useCallback, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { MenuDivider, MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { setNotify, subscribe, unsubscribe } from "@/lib/actions/subscriptions";
import type { Notify } from "@/lib/subscriptions";

const BELL: Record<Notify, IconName> = { all: "bellRing", personalized: "bell", none: "bellOff" };
const TOAST: Record<Notify, string> = {
  all: "You'll get all notifications",
  personalized: "You'll get occasional notifications",
  none: "You won't get notifications",
};

export default function SubscribeButton({
  channel,
  initial,
  signedIn = true,
  onChange,
  size = "md",
  up = false,
}: {
  channel: { id: string; name: string };
  initial: Notify | null;
  signedIn?: boolean;
  onChange?: (notify: Notify | null) => void;
  size?: "md" | "lg";
  up?: boolean;
}) {
  const height = size === "lg" ? "h-10" : "h-9";
  const place = up ? "bottom-full mb-2" : size === "lg" ? "top-12" : "top-11";
  const [notify, setLocal] = useState<Notify | null>(initial);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  const update = (value: Notify | null) => {
    setLocal(value);
    onChange?.(value);
  };

  const doSubscribe = async () => {
    if (!signedIn) return setOpen(!open);
    update("personalized");
    await subscribe(channel.id);
    toast("Subscription added");
  };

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
          aria-label={`Subscribed to ${channel.name}. Change notification settings`}
          className={`flex ${height} items-center gap-1.5 rounded-full bg-chip pr-2.5 pl-3 text-sm font-medium hover:bg-chip-hover`}
        >
          <Icon name={BELL[notify]} />
          Subscribed
          <Icon name="chevronDown" />
        </button>
      ) : (
        <button onClick={doSubscribe} className={`${height} rounded-full bg-cta px-4 text-sm font-medium text-cta-text hover:opacity-90`}>
          Subscribe
        </button>
      )}
      {open && !signedIn && (
        <div className={`absolute left-0 ${place}`}>
          <SignInCard title="Want to subscribe to this channel?" text="Sign in to subscribe to this channel." />
        </div>
      )}
      {open && signedIn && notify && (
        <MenuPanel className={`left-0 w-max min-w-[200px] ${place}`}>
          {(["all", "personalized", "none"] as const).map((value) => (
            <MenuItem key={value} icon={<Icon name={BELL[value]} />} onClick={() => choose(value)}>
              <span className={notify === value ? "font-medium" : ""}>{value === "all" ? "All" : value === "personalized" ? "Personalized" : "None"}</span>
            </MenuItem>
          ))}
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
      {confirm && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim" onClick={() => setConfirm(false)}>
          <div role="dialog" className="w-[400px] max-w-[calc(100vw-32px)] rounded-xl bg-menu p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm leading-5">Unsubscribe from {channel.name}?</p>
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
