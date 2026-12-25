import Link from "next/link";
import { Icon } from "@/components/icons";

export default function InviteNotice({ title, text, action }: { title: string; text: string; action?: { label: string; href: string } }) {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-center px-6 pt-24 text-center">
      <Icon name="community" size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl leading-8">{title}</h1>
      <p className="mt-2 text-sm leading-5 text-muted">{text}</p>
      {action && (
        <Link href={action.href} className="mt-6 flex h-10 items-center rounded-full bg-cta px-5 text-sm font-medium text-cta-text hover:opacity-90">
          {action.label}
        </Link>
      )}
    </div>
  );
}
