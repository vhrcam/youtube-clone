import Link from "next/link";

const ITEMS = [
  ["account", "/account", "Account"],
  ["notifications", "/account_notifications", "Notifications"],
  ["playback", "/account_playback", "Playback and performance"],
  ["downloads", "/account_downloads", "Downloads"],
  ["privacy", "/account_privacy", "Privacy"],
  ["apps", "/account_sharing", "Connected apps"],
  ["purchases", "/paid_memberships", "Purchases and memberships"],
  ["billing", "/account_billing", "Billing and payments"],
  ["advanced", "/account_advanced", "Advanced settings"],
] as const;

export type SettingsPage = (typeof ITEMS)[number][0];

export default function SettingsShell({ active, title, subtitle, children }: { active: SettingsPage; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex">
      <nav aria-label="Settings" className="hidden w-[240px] shrink-0 px-3 pt-[5px] md:block">
        <h2 className="mb-[17px] px-3 text-xl leading-7 font-medium">Settings</h2>
        {ITEMS.map(([key, href, label]) => (
          <Link key={key} href={href} className={`block h-10 truncate rounded-[10px] px-3 text-sm leading-10 ${key === active ? "bg-chip-hover font-bold" : "hover:bg-hover"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1 px-6">
        <div className="mx-auto max-w-[1032px] pt-8 pb-16">
          <h1 className="text-base leading-6 font-bold">{title}</h1>
          <p className="mt-10 pb-[86px] text-2xl leading-8">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-divider py-6">
      <h2 className="text-xl leading-7 font-bold">{title}</h2>
      {text && <p className="mt-2 text-xs leading-[18px] text-muted">{text}</p>}
      <div className="mt-[13px]">{children}</div>
    </section>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="sm:flex">
      <h3 className="shrink-0 pt-[7px] pr-6 text-sm leading-5 font-medium sm:w-[187px]">{label}</h3>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
