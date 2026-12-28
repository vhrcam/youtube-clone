import Link from "next/link";
import { PlayMark } from "@/components/Logo";

const FOOTER = [
  ["Help", "https://support.google.com/accounts?hl=en-US&p=account_iph"],
  ["Privacy", "https://accounts.google.com/TOS?loc=US&hl=en-US&privacy=true"],
  ["Terms", "https://accounts.google.com/TOS?loc=US&hl=en-US"],
];

export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-white text-[#1f1f1f] min-[600px]:justify-center min-[600px]:bg-[#f0f4f9] dark:bg-[#131314] dark:text-[#e3e3e3] dark:min-[600px]:bg-[#131314]">
      <div className="w-full max-w-[1088px] min-[600px]:px-6">{children}</div>
      <footer className="mt-2 flex w-full max-w-[1088px] items-center justify-between px-6 pb-6 text-xs text-[#1f1f1f] dark:text-[#e3e3e3] min-[600px]:px-6">
        <span className="rounded px-2 py-3">English (United States)</span>
        <div className="flex gap-2">
          {FOOTER.map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" className="rounded px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5">
              {label}
            </a>
          ))}
        </div>
      </footer>
    </div>
  );
}

export function AuthCard({ title, subtitle, logo, children }: { title: React.ReactNode; subtitle?: React.ReactNode; logo?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[384px] flex-col gap-x-6 bg-white px-6 pt-6 pb-9 min-[600px]:rounded-[28px] min-[600px]:p-9 min-[840px]:flex-row dark:bg-[#131314] dark:min-[600px]:bg-[#1e1f20]">
      <div className="min-[840px]:w-1/2">
        {logo ?? <PlayMark className="h-8 w-12" />}
        <h1 className="mt-6 text-[36px] leading-[44px] font-normal">{title}</h1>
        {subtitle && <div className="mt-4 text-base leading-6">{subtitle}</div>}
      </div>
      <div className="mt-6 flex flex-1 flex-col min-[840px]:mt-[74px]">{children}</div>
    </div>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = "text",
  error,
  autoFocus,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  error?: string | null;
  autoFocus?: boolean;
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="group relative block">
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          placeholder=" "
          className={`peer h-14 w-full rounded border bg-transparent px-4 pt-0 text-base outline-none focus:border-2 focus:px-[15px] ${
            error ? "border-[#b3261e] focus:border-[#b3261e] dark:border-[#f2b8b5]" : "border-[#747775] focus:border-[#0b57d0] dark:border-[#8e918f] dark:focus:border-[#a8c7fa]"
          }`}
        />
        <span
          className={`pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 bg-white px-1 text-base transition-all peer-focus:top-0 peer-focus:text-xs peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-xs dark:bg-[#1e1f20] ${
            error ? "text-[#b3261e] dark:text-[#f2b8b5]" : "text-[#444746] peer-focus:text-[#0b57d0] dark:text-[#c4c7c5] dark:peer-focus:text-[#a8c7fa]"
          }`}
        >
          {label}
        </span>
      </label>
      {error && (
        <p className="mt-2 flex items-center gap-2 text-xs text-[#b3261e] dark:text-[#f2b8b5]">
          <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor" aria-hidden>
            <path d="M12 2a10 10 0 100 20 10 10 0 000-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}

export function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-10">{children}</div>;
}

export function NextButton({ pending, children = "Next" }: { pending?: boolean; children?: React.ReactNode }) {
  return (
    <button
      disabled={pending}
      className="h-10 rounded-full bg-[#0b57d0] px-6 text-sm font-medium text-white hover:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_1px_3px_1px_rgba(0,0,0,0.15)] disabled:opacity-60 dark:bg-[#a8c7fa] dark:text-[#062e6f]"
    >
      {children}
    </button>
  );
}

export function TextButton({ children, onClick, href }: { children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls = "inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-[#0b57d0] hover:bg-[#0b57d0]/[0.08] dark:text-[#a8c7fa] dark:hover:bg-[#a8c7fa]/[0.08]";
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}
