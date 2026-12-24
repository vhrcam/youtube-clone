import { Icon } from "@/components/icons";

export default function TrackArt({ icon, className }: { icon: number; className: string }) {
  return (
    <span className={`grid shrink-0 place-items-center bg-chip-hover ${className}`}>
      <Icon name="music" size={icon} className="text-muted" />
    </span>
  );
}
