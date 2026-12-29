"use client";

import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import useSwitchAccount from "@/components/shell/useSwitchAccount";
import { formatSubscribers } from "@/lib/format";
import { ROLES } from "@/lib/roles";
import type { AccountChannel } from "@/lib/session";

const tile = "relative flex w-full items-center gap-4 rounded-xl border border-divider p-4 text-left hover:bg-hover active:bg-press";

export default function ChannelSwitcher({ accountId, channels, current }: { accountId: string; channels: AccountChannel[]; current: string | null }) {
  const switchTo = useSwitchAccount();
  return (
    <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
      <li>
        <button onClick={() => openCreateChannel(channels.length > 0)} className={`${tile} h-full`}>
          <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-chip">
            <Icon name="add" />
          </span>
          <span className="text-base">Create a channel</span>
        </button>
      </li>
      {channels.map((c) => (
        <li key={c.id}>
          <button onClick={() => switchTo(accountId, c, true)} aria-current={c.id === current || undefined} className={tile}>
            <Avatar src={c.avatar} name={c.name} size={64} />
            <span className="min-w-0 flex-1">
              <span translate="no" className="block truncate text-base leading-[22px]">{c.name}</span>
              <span translate="no" className="block truncate text-sm leading-5 text-muted">@{c.handle}</span>
              <span className="block truncate text-sm leading-5 text-muted">{c.role === "owner" ? formatSubscribers(c.subscribers) : ROLES[c.role].label}</span>
            </span>
            {c.id === current && <Icon name="check" className="shrink-0" />}
          </button>
        </li>
      ))}
    </ul>
  );
}
