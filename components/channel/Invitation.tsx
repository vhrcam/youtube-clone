"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/icons";
import { useHls } from "@/components/studio/EditorParts";
import { toast } from "@/components/Toast";
import { acceptCollaboration } from "@/lib/actions/collabs";
import type { Invite } from "@/lib/collabs";

const button = "flex h-10 items-center rounded-full px-5 text-sm font-medium";

function Preview({ video }: { video: Invite["video"] }) {
  const ref = useRef<HTMLVideoElement>(null);
  useHls(ref, `/stream/${video.id}/master.m3u8`, 0);
  return <video ref={ref} controls playsInline poster={video.thumbnail} className={`mx-auto rounded-xl bg-black ${video.isShort ? "aspect-[9/16] h-[480px]" : "aspect-video w-full"}`} />;
}

export default function Invitation({ invite }: { invite: Invite }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { owner, video } = invite;
  const joined = invite.state === "active";

  const accept = async () => {
    setBusy(true);
    const result = await acceptCollaboration(invite.id);
    setBusy(false);
    if ("error" in result) return toast(result.error);
    toast("You're now a collaborator on this video");
    router.refresh();
  };

  const facts: [IconName, string][] = [
    ["community", "Your channel name and a Subscribe button show on the video"],
    ["barChart", invite.analytics ? "You can view analytics for this video, but not its revenue" : `Only ${owner.name} can view analytics for this video`],
    ["purchases", `Views and revenue go to ${owner.name}`],
  ];

  return (
    <div className="mx-auto max-w-[640px] px-6 pt-6 pb-16">
      <div className="flex items-center gap-4">
        <Link href={`/@${owner.handle}`} aria-label={owner.name}>
          <Avatar src={owner.avatar} name={owner.name} size={48} />
        </Link>
        <h1 className="text-xl leading-7 font-bold">{joined ? `You're a collaborator on this video by ${owner.name}` : `${owner.name} invited you to collaborate on a video`}</h1>
      </div>
      <div className="mt-6">
        {video.ready ? (
          <Preview video={video} />
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-xl bg-chip px-6 text-center text-sm text-muted">This video is still uploading. Come back soon to watch it and accept.</div>
        )}
      </div>
      <h2 translate="no" className="mt-4 text-lg leading-[26px] font-medium">{video.title}</h2>
      {video.description && <p translate="no" className="mt-1 line-clamp-3 text-sm leading-5 whitespace-pre-line text-muted">{video.description}</p>}
      <ul className="mt-5 space-y-3 text-sm">
        {facts.map(([icon, text]) => (
          <li key={icon} className="flex items-center gap-4">
            <Icon name={icon} className="shrink-0 text-muted" />
            {text}
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap gap-2">
        {joined ? (
          <>
            {(video.visibility === "public" || video.visibility === "unlisted") && (
              <Link href={video.isShort ? `/shorts/${video.id}` : `/watch?v=${video.id}`} className={`${button} bg-cta text-cta-text hover:opacity-90`}>
                Watch video
              </Link>
            )}
            <Link href="/studio/content?tab=collaborations" className={`${button} bg-chip hover:bg-chip-hover`}>
              Manage in YouTube Studio
            </Link>
          </>
        ) : (
          <button onClick={accept} disabled={busy || !video.ready} className={`${button} bg-cta text-cta-text hover:opacity-90 disabled:bg-chip disabled:text-muted`}>
            Accept
          </button>
        )}
      </div>
    </div>
  );
}
