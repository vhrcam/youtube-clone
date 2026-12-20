import type { ReactNode } from "react";
import { PlayMark } from "@/components/Logo";

export const muted = "text-[#444746] dark:text-[#c4c7c5]";
export const line = "border-[#c4c7c5] dark:border-[#444746]";
export const link = "text-[#0b57d0] hover:underline dark:text-[#a8c7fa]";
export const round = "grid shrink-0 place-items-center rounded-full text-[#444746] hover:bg-[#444746]/[.08] dark:text-[#c4c7c5] dark:hover:bg-[#c4c7c5]/[.08]";
export const textButton = "h-10 rounded-full px-3 text-sm font-medium text-[#0b57d0] hover:bg-[#0b57d0]/[.08] disabled:opacity-40 dark:text-[#a8c7fa] dark:hover:bg-[#a8c7fa]/[.08]";

export function ActivityHeading({ title, text, icon = <PlayMark className="h-10 w-14" /> }: { title: string; text?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 pt-6 pb-8 text-center">
      {icon}
      <h1 className="mt-4 text-[28px] leading-9">{title}</h1>
      {text && <p className={`mt-2 max-w-[560px] text-sm leading-5 ${muted}`}>{text}</p>}
    </div>
  );
}

export function Spinner() {
  return <div role="progressbar" className="mx-auto my-6 size-8 animate-spin rounded-full border-4 border-[#0b57d0]/20 border-t-[#0b57d0] dark:border-[#a8c7fa]/20 dark:border-t-[#a8c7fa]" />;
}
