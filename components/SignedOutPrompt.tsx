import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";

export default function SignedOutPrompt({ icon, title, text, next }: { icon: IconName; title: string; text: string; next: string }) {
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <Icon name={icon} size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl leading-[34px] font-semibold">{title}</h1>
      <p className="mt-3 text-sm text-text">{text}</p>
      <Link
        href={`/signin?next=${encodeURIComponent(next)}`}
        className="mt-6 flex h-9 items-center gap-1.5 rounded-full border border-divider pr-[15px] pl-2 text-sm font-medium text-blue hover:border-transparent hover:bg-blue-hover"
      >
        <Icon name="account" />
        Sign in
      </Link>
    </div>
  );
}
