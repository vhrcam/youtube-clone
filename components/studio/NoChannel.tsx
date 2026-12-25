"use client";

import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import { AccountRow } from "@/components/shell/AccountMenu";
import { toast } from "@/components/Toast";
import { switchAccount } from "@/lib/actions/account";
import { ROLES } from "@/lib/roles";
import type { SignedInAccount } from "@/lib/session";

export default function NoChannel({ account }: { account?: SignedInAccount }) {
  const open = async (userId: string, channelId: string) => {
    const result = await switchAccount(userId, channelId);
    if ("error" in result) return toast(result.error ?? "Something went wrong");
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the other channel's pages kept in memory
    location.assign("/studio");
  };
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <Icon name="yourVideos" size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl">Create a channel to get started</h1>
      <p className="mt-2 text-sm text-muted">You need a channel to upload videos and use YouTube Studio.</p>
      <button onClick={() => openCreateChannel()} className="mt-6 h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
        Create channel
      </button>
      {account && account.channels.length > 0 && (
        <div className="mt-10 w-[360px] max-w-full rounded-lg border border-studio-border bg-studio-card py-2 text-left">
          <p className="px-4 py-2 text-[13px] text-muted">Channels you have access to</p>
          {account.channels.map((c) => (
            <AccountRow key={c.id} name={c.name} detail={`@${c.handle} • ${ROLES[c.role].label}`} avatar={c.avatar} active={false} onClick={() => open(account.id, c.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
