import { Icon } from "@/components/icons";
import { formatDuration } from "@/lib/format";

export function ProgressBar({ progress }: { progress: number | null }) {
  if (!progress) return null;
  return (
    <div className="absolute inset-x-0 bottom-0 h-1 bg-[rgba(255,255,255,0.4)]">
      <div className="h-full bg-gradient-to-r from-[#ff0033] to-[#ff2791]" style={{ width: `${Math.max(2, progress * 100)}%` }} />
    </div>
  );
}

export default function Thumbnail({
  src,
  duration,
  progress,
  vertical = false,
  rounded = "rounded-xl",
  badge = true,
  live = false,
  premiere = null,
  fresh = false,
}: {
  src: string;
  duration: number;
  progress: number | null;
  vertical?: boolean;
  rounded?: string;
  badge?: boolean;
  live?: boolean;
  premiere?: "upcoming" | "premiering" | null;
  fresh?: boolean;
}) {
  const corner = `absolute ${rounded === "rounded-lg" ? "right-1 bottom-1" : "right-2 bottom-2"} rounded px-1 py-px text-xs leading-[18px] font-medium text-white`;
  return (
    <div className={`relative overflow-hidden bg-skeleton ${vertical ? "aspect-[2/3]" : "aspect-video"} ${rounded}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      {badge && live && (
        <span className={`flex items-center gap-0.5 [background:rgba(225,0,45,0.9)] ${corner}`}>
          <Icon name="live" size={12} />
          LIVE
        </span>
      )}
      {badge && premiere && (
        <span className={`${corner} ${premiere === "upcoming" ? "[background:rgba(0,0,0,0.6)]" : "[background:rgba(225,0,45,0.9)]"}`}>
          {premiere === "upcoming" ? "UPCOMING" : "PREMIERE"}
        </span>
      )}
      {badge && !live && !premiere && duration > 0 && (
        <span className={`[background:rgba(0,0,0,0.6)] ${corner}`}>{formatDuration(duration)}</span>
      )}
      {fresh && <span className="absolute top-1 left-1 rounded bg-white px-1 py-px text-xs leading-[18px] font-medium text-[#0f0f0f]">New</span>}
      <ProgressBar progress={progress} />
    </div>
  );
}
