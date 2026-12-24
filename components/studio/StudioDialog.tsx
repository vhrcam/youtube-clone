import { Icon } from "@/components/icons";

export const textButton = "h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent";
export const blueButton = "h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted";

export default function StudioDialog({
  title,
  width = 560,
  scroll = false,
  onClose,
  children,
  actions,
}: {
  title: string;
  width?: number;
  scroll?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="flex max-h-full max-w-full flex-col rounded-lg bg-studio-card" style={{ width }}>
        <div className="flex items-center justify-between gap-4 pt-4 pr-3 pl-6">
          <h2 className="text-xl font-medium">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className={`px-6 pt-3 pb-2 ${scroll ? "min-h-0 overflow-y-auto" : ""}`}>{children}</div>
        <div className="flex justify-end gap-2 px-6 py-4">{actions}</div>
      </div>
    </div>
  );
}
