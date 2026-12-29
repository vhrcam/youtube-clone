import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { Symbol, type SymbolName } from "./icons";

export const soft = "text-[#444746] dark:text-[#c4c7c5]";
export const inline = "text-[#0b57d0] underline dark:text-[#a8c7fa]";
export const iconButton = "-mr-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-[#444746]/[.08] disabled:opacity-40 dark:hover:bg-[#c4c7c5]/[.08]";

export function Title({ children, text, back }: { children: ReactNode; text?: ReactNode; back?: string }) {
  return (
    <div className="mt-3.5 mb-[30px] px-2">
      <h1 className="relative text-[28px] leading-9">
        {back && (
          <Link href={back} aria-label="Back" className="absolute top-1/2 right-full mr-2 grid size-10 -translate-y-1/2 place-items-center rounded-full hover:bg-[#444746]/[.08] max-[1024px]:static max-[1024px]:mb-2 max-[1024px]:-ml-2 max-[1024px]:translate-y-0 dark:hover:bg-[#c4c7c5]/[.08]">
            <Symbol name="back" />
          </Link>
        )}
        {children}
      </h1>
      {text && <p className={`mt-2 text-sm leading-5 ${soft}`}>{text}</p>}
    </div>
  );
}

export function Section({ title, text, small = false, children }: { title: string; text?: ReactNode; small?: boolean; children?: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="px-2">
        <h2 className={small ? "text-base leading-6 font-medium" : "text-[22px] leading-7"}>{title}</h2>
        {text && <p className={`text-sm leading-5 ${small ? "mt-1" : "mt-2"} ${soft}`}>{text}</p>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

export const Cards = ({ children }: { children: ReactNode }) => (
  <div className="space-y-0.5 *:rounded *:bg-white *:first:rounded-t-[20px] *:last:rounded-b-[20px] *:dark:bg-[#1e1f20]">{children}</div>
);

export function Row({ icon, title, children, end, href, download = false }: { icon: SymbolName | ReactElement; title: string; children?: ReactNode; end?: ReactNode; href?: string; download?: boolean }) {
  const cls = "flex min-h-[68px] w-full items-center gap-5 px-6 py-3 text-left";
  const hover = "hover:bg-[#f8fafd] dark:hover:bg-[#282a2c]";
  const inside = (
    <>
      {typeof icon === "string" ? <Symbol name={icon} /> : icon}
      <span className="min-w-0 flex-1">
        <span className="block text-base leading-6 font-medium">{title}</span>
        {children && <span className={`block text-sm leading-5 [overflow-wrap:anywhere] ${soft}`}>{children}</span>}
      </span>
      {end}
    </>
  );
  if (!href) return <div className={cls}>{inside}</div>;
  return download ? (
    <a href={href} download className={`${cls} ${hover}`}>
      {inside}
    </a>
  ) : (
    <Link href={href} className={`${cls} ${hover}`}>
      {inside}
    </Link>
  );
}

export const State = ({ on }: { on: boolean }) => (
  <span className={`mt-2 mb-1 inline-flex h-6 items-center gap-1.5 rounded-full pr-2 text-sm ${on ? "bg-[#c2e7ff] pl-1 text-[#004a77] dark:bg-[#004a77] dark:text-[#c2e7ff]" : "bg-[#e1e3e1] pl-2 text-[#444746] dark:bg-[#444746] dark:text-[#e3e3e3]"}`}>
    {on && <Symbol name="check" className="size-[18px]" />}
    {on ? "On" : "Off"}
  </span>
);

export const outside = (href: string) => (href.startsWith("https:") ? { target: "_blank", rel: "noreferrer" } : {});

export function Chip({ href, icon, children }: { href: string; icon?: SymbolName; children: ReactNode }) {
  return (
    <Link href={href} {...outside(href)} className={`inline-flex h-8 items-center gap-2 rounded-lg border border-[#747775] pr-4 text-sm font-medium hover:bg-[#444746]/[.08] dark:border-[#8e918f] dark:hover:bg-[#c4c7c5]/[.08] ${icon ? "pl-2" : "pl-4"}`}>
      {icon && <Symbol name={icon} className="size-[18px] text-[#0b57d0] dark:text-[#a8c7fa]" />}
      {children}
    </Link>
  );
}
