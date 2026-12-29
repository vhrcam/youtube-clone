"use client";

import Link from "next/link";
import { useId, useRef } from "react";
import { Icon, type IconName } from "@/components/icons";
import type { Notice } from "@/lib/notices";
import { secondary } from "./styles";

const TONES: Record<Notice["tone"], [IconName, string]> = {
  red: ["blocked", "text-[#ba0c2f] dark:text-[#ff4e45]"],
  yellow: ["alert", "text-[#7a2e0e] dark:text-[#f9ab00]"],
  gray: ["info", "text-muted"],
};

export const Mark = ({ tone }: { tone: Notice["tone"] }) => <Icon name={TONES[tone][0]} size={20} className={`shrink-0 ${TONES[tone][1]}`} />;

export default function Notices({ notices, checking = false }: { notices: Notice[]; checking?: boolean }) {
  const id = `notices${useId().replace(/\W/g, "")}`;
  const card = useRef<HTMLDivElement>(null);
  if (checking) {
    return (
      <span className="flex items-center gap-2">
        <Icon name="checking" size={20} className="shrink-0" />
        Checking
      </span>
    );
  }
  if (!notices.length) return <span className="text-muted">–</span>;
  return (
    <div onMouseEnter={() => card.current?.showPopover()} onMouseLeave={() => card.current?.hidePopover()} className="w-fit">
      <button type="button" popoverTarget={id} style={{ anchorName: `--${id}` }} className="block space-y-1.5 text-left">
        {notices.map((n) => (
          <span key={n.label} className="flex gap-2">
            <Mark tone={n.tone} />
            {n.label}
          </span>
        ))}
      </button>
      <div
        ref={card}
        id={id}
        popover="auto"
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block, flip-inline" }}
        className="m-0 w-[320px] rounded-lg bg-menu p-4 text-sm text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        <h3 className="text-base font-medium">Impact summary</h3>
        <ul className="mt-3 space-y-4">
          {notices.map((n) => (
            <li key={n.label} className="flex gap-3">
              <Mark tone={n.tone} />
              <div className="min-w-0">
                <p className="font-medium">{n.label}</p>
                <p className="mt-0.5 text-muted">{n.impact}</p>
                <p className="mt-1 text-xs text-muted">{`Cause: ${n.cause}`}</p>
                {n.link && (
                  <Link href={n.link[0]} className={`${secondary} mt-2`}>
                    {n.link[1]}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
