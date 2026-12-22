"use client";

import Link from "next/link";
import Avatar from "@/components/Avatar";
import { LINE } from "@/components/comments/context";
import { Icon } from "@/components/icons";
import { HowItWasMade, Linkified } from "@/components/watch/Description";
import { formatSubscribers } from "@/lib/format";
import type { Short } from "@/lib/shorts";

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <span className="text-lg leading-[26px] font-bold">{value}</span>
      <span className="text-xs leading-[18px] text-muted">{label}</span>
    </div>
  );
}

export default function DescriptionPanel({ short, likes, onClose }: { short: Short; likes: number; onClose: () => void }) {
  const date = new Date(short.publishedAt);
  const channel = short.channel;
  return (
    <div className="flex h-full flex-col">
      <div className={`flex h-[57px] shrink-0 items-center border-b pr-2 pl-4 ${LINE}`}>
        <h2 className="text-xl leading-7 font-bold">Description</h2>
        <button aria-label="Close" className="ml-auto grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <h3 className="text-lg leading-[26px] font-bold break-words">{short.title}</h3>
        <div className={`mt-4 flex border-b pb-4 ${LINE}`}>
          <Fact value={short.showLikes ? likes.toLocaleString("en-US") : "—"} label="Likes" />
          <Fact value={short.views.toLocaleString("en-US")} label="Views" />
          <Fact value={date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} label={String(date.getFullYear())} />
        </div>
        {short.description && (
          <p className="mt-4 text-sm leading-5 break-words whitespace-pre-wrap">
            <Linkified text={short.description} />
          </p>
        )}
        {short.altered && (
          <section className="mt-6">
            <HowItWasMade />
          </section>
        )}
        <Link href={`/@${channel.handle}`} className="mt-6 flex items-center gap-3">
          <Avatar src={channel.avatar} name={channel.name} size={40} />
          <span className="min-w-0">
            <span className="block truncate text-base leading-[22px] font-medium">{channel.name}</span>
            <span className="block text-xs leading-[18px] text-muted">{formatSubscribers(channel.subscribers)}</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
