export default function KidsPromo({ below }: { below: boolean }) {
  return (
    <div className={`rounded-xl bg-chip px-3 pt-3 pb-2 text-sm leading-5 ${below ? "@min-[812px]:w-[calc(50%+6px)]" : "@min-[812px]:flex-1"}`}>
      <div className="font-medium">Try YouTube Kids</div>
      <div className="mt-3 flex h-6 items-center">
        <svg viewBox="0 0 48 48" className="mr-3 size-6 shrink-0" stroke="#282828" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
          <path fill="#f00" d="M5 19c-.5-5.5 2-7.7 7-8.4 7-1 15-1.800 22-2 5 0 7.400 2.400 8.100 7.200.6 4.600 1 8.600 1.200 12.200.1 5-2 7.600-7 8.200-7 .7-12.300.9-20.300 2.600-5.200 1-8-.6-8.900-5.700C6 28.500 5.400 24 5 19Z" />
          <path fill="#fff" d="m19.3 18 11.7 4.8-10.3 7Z" />
        </svg>
        <span className="min-w-0 flex-1 truncate">An app made just for kids</span>
        <a href="https://www.youtubekids.com" target="_blank" rel="noreferrer" className="mr-px flex h-6 shrink-0 items-center rounded-full bg-chip px-3 text-xs font-medium hover:bg-chip-hover">
          Open site
        </a>
      </div>
    </div>
  );
}
