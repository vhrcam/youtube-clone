const PATHS = {
  trash:
    "M19 3h-4V2a1 1 0 00-1-1h-4a1 1 0 00-1 1v1H5a2 2 0 00-2 2h18a2 2 0 00-2-2ZM6 19V7H4v12a4 4 0 004 4h8a4 4 0 004-4V7h-2v12a2 2 0 01-2 2H8a2 2 0 01-2-2Zm4-11a1 1 0 00-1 1v8a1 1 0 102 0V9a1 1 0 00-1-1Zm4 0a1 1 0 00-1 1v8a1 1 0 002 0V9a1 1 0 00-1-1Z",
  pause: "M9 3H7a2 2 0 00-2 2v14a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2Zm8 0h-2a2 2 0 00-2 2v14a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2ZM7 19V5h2v14H7Zm8 0V5h2v14h-2Z",
  play: "M8 5.14v13.72a1 1 0 001.53.85l11-6.86a1 1 0 000-1.7l-11-6.86A1 1 0 008 5.14Zm2 1.8L18.12 12 10 17.06V6.94Z",
  liveChat:
    "M4 2a2 2 0 00-2 2v18.5a.5.5 0 00.85.35L7.7 18H20a2 2 0 002-2V4a2 2 0 00-2-2H4Zm0 2h16v12H6.88L4 18.88V4Zm3 3a1 1 0 000 2h10a1 1 0 100-2H7Zm0 4a1 1 0 000 2h6a1 1 0 100-2H7Z",
};

export function HistoryIcon({ name, className = "size-6" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 fill-current ${className}`} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
