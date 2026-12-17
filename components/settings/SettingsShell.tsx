import Link from "next/link";

const ITEMS = [
  ["account", "/account", "Account"],
  ["notifications", "/account_notifications", "Notifications"],
  ["playback", "/account_playback", "Playback and performance"],
  ["downloads", "/account_downloads", "Downloads"],
  ["privacy", "/account_privacy", "Privacy"],
  ["apps", "/account_sharing", "Connected apps"],
  ["billing", "/account_billing", "Billing and payments"],
  ["advanced", "/account_advanced", "Advanced settings"],
] as const;

export type SettingsPage = (typeof ITEMS)[number][0];

export default function SettingsShell({ active, title, subtitle, children }: { active: SettingsPage; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex">
      <nav aria-label="Settings" className="hidden w-[240px] shrink-0 border-r border-divider pt-4 md:block">
        <h2 className="px-6 py-3 text-xs font-medium tracking-wide text-muted uppercase">Settings</h2>
        {ITEMS.map(([key, href, label]) => (
          <Link key={key} href={href} className={`flex h-10 items-center px-6 text-sm hover:bg-hover ${key === active ? "bg-chip font-medium" : ""}`}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0 max-w-[880px] flex-1 px-8 pt-8 pb-16">
        <h1 className="text-[28px] leading-9">{title}</h1>
        <p className="mt-2 text-sm text-muted">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-divider py-6">
      <h2 className="text-xl">{title}</h2>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
