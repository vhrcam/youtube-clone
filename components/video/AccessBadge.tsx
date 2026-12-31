import type { VideoCard } from "@/lib/videos";
import MembersOnly from "./MembersOnly";

export default function AccessBadge({ video, className = "" }: { video: Pick<VideoCard, "membersOnly" | "membersFirst" | "paid">; className?: string }) {
  if (video.membersOnly) return <MembersOnly first={video.membersFirst} className={className} />;
  if (!video.paid) return null;
  return <span className={`inline-block w-fit rounded bg-chip px-1 text-xs leading-[18px] font-medium text-muted ${className}`}>Buy or rent</span>;
}
