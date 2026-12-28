"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { toast } from "@/components/Toast";
import { answerChannelInvite } from "@/lib/actions/members";
import type { ChannelInvite } from "@/lib/members";
import { ROLES } from "@/lib/roles";

const button = "h-10 rounded-full px-5 text-sm font-medium disabled:opacity-50";

export default function ChannelInvitation({ invite: { id, role, channel } }: { invite: Pick<ChannelInvite, "id" | "role" | "channel"> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const answer = async (accept: boolean) => {
    setBusy(true);
    const result = await answerChannelInvite(id, accept);
    setBusy(false);
    if (result.error) {
      toast(result.error);
      return router.refresh();
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the other channel's pages kept in memory
    if (accept) return location.assign("/studio");
    toast("Invitation declined");
    router.push("/");
  };

  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-center px-6 pt-16 text-center">
      <Avatar src={channel.avatar} name={channel.name} size={96} />
      <h1 className="mt-6 text-2xl leading-8"><span translate="no">{channel.name}</span> invited you to help manage their channel</h1>
      <p translate="no" className="mt-1 text-sm text-muted">@{channel.handle}</p>
      <div className="mt-6 w-full rounded-xl bg-chip px-5 py-4 text-left">
        <p className="text-sm font-medium">{ROLES[role].label}</p>
        <p className="mt-1 text-sm text-muted">{ROLES[role].text}.</p>
      </div>
      <div className="mt-6 flex gap-2">
        <button disabled={busy} onClick={() => answer(false)} className={`${button} bg-chip hover:bg-chip-hover`}>
          Decline
        </button>
        <button disabled={busy} onClick={() => answer(true)} className={`${button} bg-cta text-cta-text hover:opacity-90`}>
          Accept
        </button>
      </div>
    </div>
  );
}
