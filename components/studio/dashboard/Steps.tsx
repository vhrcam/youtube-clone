import { Icon } from "@/components/icons";

export default function Steps({ at, total, onChange }: { at: number; total: number; onChange: (at: number) => void }) {
  const arrow = "flex size-8 items-center justify-center rounded-full text-text enabled:hover:bg-hover disabled:text-muted";
  return (
    <div className="-mr-2 flex items-center gap-1 text-xs text-muted">
      <button aria-label="Previous" disabled={!at} onClick={() => onChange(at - 1)} className={arrow}>
        <Icon name="chevronLeft" />
      </button>
      {at + 1} / {total}
      <button aria-label="Next" disabled={at === total - 1} onClick={() => onChange(at + 1)} className={arrow}>
        <Icon name="chevronRight" />
      </button>
    </div>
  );
}
