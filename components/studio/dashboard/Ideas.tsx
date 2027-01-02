"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { openFeedback } from "@/components/shell/FeedbackPanel";
import type { Idea } from "@/lib/dashboard";
import { secondary } from "../styles";
import Card from "./Card";
import Steps from "./Steps";

const KEY = "studio-ideas-dismissed";
const read = () => localStorage.getItem(KEY) ?? "";
const subscribe = (changed: () => void) => {
  window.addEventListener(KEY, changed);
  return () => window.removeEventListener(KEY, changed);
};

export default function Ideas({ channelId, ideas }: { channelId: string; ideas: Idea[] }) {
  const dismissed = useSyncExternalStore(subscribe, read, () => "").split(" ");
  const [at, setAt] = useState(0);
  const [menu, setMenu] = useState(false);
  const close = () => setMenu(false);
  const ref = useDismiss<HTMLDivElement>(menu, close);
  const list = ideas.filter((i) => !dismissed.includes(`${channelId}:${i.id}`));
  if (!list.length) return null;
  const page = Math.min(at, list.length - 1);
  const idea = list[page];
  const dismiss = () => {
    close();
    localStorage.setItem(KEY, [...dismissed.filter(Boolean), `${channelId}:${idea.id}`].join(" "));
    window.dispatchEvent(new Event(KEY));
  };
  return (
    <Card
      title="Ideas for you"
      end={list.length > 1 && <Steps at={page} total={list.length} onChange={setAt} />}
    >
      <h3 className="mt-6 text-base leading-[22px] font-medium">{idea.title}</h3>
      <div className="mt-3 flex min-h-[116px] items-start justify-between gap-4">
        <p className="min-w-0 flex-1 text-sm text-muted">{idea.text}</p>
        <span className="flex size-[116px] shrink-0 items-center justify-center rounded-full border-[6px] border-[#ffe0ff] bg-gradient-to-br from-[#ffa594] to-[#ff7ad9] text-[#0f0f0f]">
          <Icon name={idea.icon} size={52} />
        </span>
      </div>
      <div className="mt-6 flex items-center gap-1">
        <Link href={idea.href} className={secondary}>
          {idea.action}
        </Link>
        <div ref={ref} className="relative">
          <button aria-label="More actions" onClick={() => setMenu(!menu)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="more" />
          </button>
          {menu && (
            <MenuPanel className="top-11 left-0 w-max min-w-[180px]">
              <MenuItem icon={<Icon name="close" />} onClick={dismiss}>
                Dismiss
              </MenuItem>
              <MenuItem
                icon={<Icon name="feedback" />}
                onClick={() => {
                  close();
                  openFeedback();
                }}
              >
                Send feedback
              </MenuItem>
            </MenuPanel>
          )}
        </div>
      </div>
    </Card>
  );
}
