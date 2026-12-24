import Link from "next/link";
import { Icon } from "@/components/icons";
import type { ChannelRef } from "@/lib/session";

export function ChannelLabel({ name, verified }: { name: string; verified: boolean }) {
  return (
    <>
      <span className="truncate">{name}</span>
      {verified && <Icon name="verified" size={14} className="shrink-0" />}
    </>
  );
}

export default function ChannelName({ channel, className = "" }: { channel: ChannelRef; className?: string }) {
  return (
    <Link href={`/@${channel.handle}`} className={`inline-flex max-w-full items-center gap-1 hover:text-text ${className}`} title={channel.name}>
      <ChannelLabel name={channel.name} verified={channel.verified} />
    </Link>
  );
}
