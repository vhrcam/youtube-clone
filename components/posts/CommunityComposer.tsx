"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";
import SignInCard from "@/components/SignInCard";
import { toast } from "@/components/Toast";
import { subscribe } from "@/lib/actions/subscriptions";
import type { ChannelRef } from "@/lib/session";
import { WAITS } from "@/lib/videoOptions";
import PostComposer from "./PostComposer";

export default function CommunityComposer({
  community,
  me,
  signedIn,
  block,
  members,
}: {
  community: { id: string; wait: number };
  me: ChannelRef | null;
  signedIn: boolean;
  block: "off" | "subscribe" | "wait" | null;
  members: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<HTMLElement | null>(null);
  const duration = community.wait ? WAITS.find(([ms]) => ms === community.wait)?.[1] : null;

  const start = (at: HTMLElement) => {
    if (!signedIn) return setCard(card ? null : at);
    if (!me) return openCreateChannel();
    if (block === "subscribe") {
      return toast("Subscribe to post in this community", {
        action: {
          label: "Subscribe",
          onClick: async () => {
            await subscribe(community.id);
            toast(duration ? `Subscription added. You can post here in ${duration}.` : "Subscription added");
            router.refresh();
          },
        },
      });
    }
    if (block) return toast(`You can post here after you've been subscribed for ${duration}`);
    setOpen(true);
  };

  if (open && me) return <PostComposer channel={me} members={members} communityId={me.id === community.id ? undefined : community.id} onClose={() => setOpen(false)} />;
  return (
    <>
      <button type="button" onClick={(e) => start(e.currentTarget)} className="flex h-10 w-full items-start gap-4 text-left">
        {me ? <Avatar src={me.avatar} name={me.name} size={40} /> : <Icon name="accountFilled" size={40} className="shrink-0 text-muted" />}
        <span className="flex-1 border-b border-outline pb-1 text-base leading-[22px] text-muted">What&apos;s on your mind?</span>
      </button>
      {card && <SignInCard anchor={card} title="Want to post in this community?" text="Sign in to share what's on your mind." onClose={() => setCard(null)} />}
    </>
  );
}
