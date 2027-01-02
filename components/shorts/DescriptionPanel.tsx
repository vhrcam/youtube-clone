"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { HowItWasMade, Linkified } from "@/components/watch/Description";
import { formatAgoShort, formatCount } from "@/lib/format";
import type { Short } from "@/lib/shorts";

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-1 text-center">
      <div className="mb-0.5 text-xl leading-7 font-bold">{value}</div>
      <div className="text-xs leading-[18px] font-medium text-muted">{label}</div>
    </div>
  );
}

function PublishedFact({ at }: { at: number }) {
  const [now] = useState(Date.now);
  if (now - at < 86_400_000) return <Fact value={formatAgoShort(at, now).replace(" ago", "")} label="Ago" />;
  const date = new Date(at);
  const day = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const year = String(date.getFullYear());
  return date.getFullYear() === new Date(now).getFullYear() ? <Fact value={day} label={year} /> : <Fact value={year} label={day} />;
}

export default function DescriptionPanel({ short, likes, onClose }: { short: Short; likes: number; onClose: () => void }) {
  const channel = short.channel;
  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mx-1 flex">
        <h2 translate="no" className="mr-2 min-w-0 flex-1 text-2xl leading-[34px] font-bold break-words [&_a]:font-normal">
          <Linkified text={short.title} times={false} />
        </h2>
        <button aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-hover active:bg-press" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <Link href={`/@${channel.handle}`} className="flex h-[46px] items-center gap-2 text-sm leading-5 font-medium">
        <Avatar src={channel.avatar} name={channel.name} size={36} />
        <span translate="no" className="truncate">{channel.name}</span>
      </Link>
      <div className="flex justify-around py-4">
        <Fact value={short.showLikes ? formatCount(likes) : "—"} label="Likes" />
        <Fact value={formatCount(short.views)} label="Views" />
        <PublishedFact at={short.publishedAt} />
      </div>
      {short.description && (
        <p translate="no" className="mb-4 rounded-xl bg-chip p-3 text-sm leading-5 break-words whitespace-pre-wrap">
          <Linkified text={short.description} links={false} times={false} />
        </p>
      )}
      <HowItWasMade made={short.altered ? "ai" : short.autoDubbed ? "dubbed" : null} />
    </div>
  );
}
