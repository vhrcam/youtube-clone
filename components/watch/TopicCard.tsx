"use client";

import { useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { HIDDEN_TOPICS, type TopicPanel } from "@/lib/topics";

function hideTopic(id: string) {
  const hidden = document.cookie.match(new RegExp(`(?:^|; )${HIDDEN_TOPICS}=([^;]*)`))?.[1].split(".") ?? [];
  document.cookie = `${HIDDEN_TOPICS}=${[...hidden, id].join(".")}; path=/; max-age=31536000; samesite=lax`;
}

export default function TopicCard({ panel }: { panel: TopicPanel }) {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const menu = useDismiss<HTMLDivElement>(open, close);
  if (hidden) return null;
  return (
    <section aria-label={panel.title} className="my-3 flex items-start gap-2 rounded-xl border border-divider py-3 pr-2 pl-4">
      <a href={panel.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
        <span className="block text-sm leading-5 font-medium">{panel.title}</span>
        <span className="mt-1 line-clamp-2 text-xs leading-[18px] text-muted">{panel.text}</span>
        <span className="mt-1 flex items-center gap-1 text-xs leading-[18px] text-muted">
          {panel.source}
          <Icon name="external" size={16} />
        </span>
      </a>
      <div ref={menu} className="relative shrink-0">
        <button aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-9 place-items-center rounded-full hover:bg-hover">
          <Icon name="more" size={20} />
        </button>
        {open && (
          <MenuPanel className="top-9 right-0 w-max">
            <MenuItem
              icon={<Icon name="close" />}
              onClick={() => {
                hideTopic(panel.id);
                setHidden(true);
              }}
            >
              Don&apos;t show this again
            </MenuItem>
          </MenuPanel>
        )}
      </div>
    </section>
  );
}
