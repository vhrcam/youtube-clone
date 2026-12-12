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
}: {
  src: string;
  duration: number;
  progress: number | null;
  vertical?: boolean;
  rounded?: string;
  badge?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden bg-skeleton ${vertical ? "aspect-[9/16]" : "aspect-video"} ${rounded}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      {badge && duration > 0 && (
        <span className="absolute right-2 bottom-2 rounded px-1 text-xs leading-[18px] font-medium text-white [background:rgba(0,0,0,0.6)]">
          {formatDuration(duration)}
        </span>
      )}
      <ProgressBar progress={progress} />
    </div>
  );
}
