import Link from "next/link";

const TABS = [
  { label: "Music & Podcasts", href: "/feed/charts" },
  { label: "Hype", href: "/feed/hype" },
];

export const chartsWidth = "mx-auto w-[calc(100%-48px)] sm:w-[round(down,calc(100%_-_32px),214px)]";

export default function ChartsHeader({ active }: { active: "/feed/charts" | "/feed/hype" }) {
  return (
    <div className="border-b border-divider">
      <div className={chartsWidth}>
        <h1 className="pt-6 text-4xl leading-[50px] font-bold">Charts</h1>
        <nav className="mt-3 flex gap-6">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`flex h-12 items-center border-b-2 px-1 text-base font-medium ${t.href === active ? "border-text text-text" : "border-transparent text-muted hover:border-muted"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
