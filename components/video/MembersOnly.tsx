export default function MembersOnly({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex w-fit items-center gap-1 rounded bg-chip px-1 text-xs leading-[18px] font-medium text-[#2ba640] ${className}`}>
      <svg viewBox="0 0 24 24" className="size-3" fill="currentColor" aria-hidden>
        <path d="M12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2z" />
      </svg>
      Members only
    </span>
  );
}
