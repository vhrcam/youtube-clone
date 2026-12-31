export default function MembersOnly({ first = false, className = "" }: { first?: boolean; className?: string }) {
  return (
    <span className={`inline-flex w-fit items-center gap-1 rounded-sm pr-1 text-xs leading-[18px] font-medium text-[#107516] dark:text-[#2ba640] ${className}`}>
      <svg viewBox="0 0 12 12" className="size-3" fill="currentColor" aria-hidden>
        <path d="M6 .5a5.5 5.5 0 100 11 5.5 5.5 0 000-11Zm.27 2.045.906 1.837 2.027.295a.3.3 0 01.166.511l-1.467 1.43.346 2.019a.3.3 0 01-.435.316L6 8l-1.813.953a.3.3 0 01-.435-.316l.346-2.019-1.467-1.43a.3.3 0 01.166-.511l2.027-.295.907-1.837a.3.3 0 01.539 0Z" />
      </svg>
      {first ? "Members first" : "Members only"}
    </span>
  );
}
