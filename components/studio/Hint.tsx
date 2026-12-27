"use client";

import { useId, useRef } from "react";
import { Icon } from "@/components/icons";
import { openArticle } from "@/components/shell/HelpPanel";

export function LearnMore({ article }: { article: string }) {
  return (
    <button type="button" onClick={() => openArticle(article)} className="text-blue hover:underline">
      Learn more
    </button>
  );
}

export default function Hint({ about, article, children }: { about: string; article: string; children: React.ReactNode }) {
  const id = `hint${useId().replace(/\W/g, "")}`;
  const tip = useRef<HTMLDivElement>(null);
  return (
    <span className="inline-flex" onMouseLeave={() => tip.current?.hidePopover()}>
      <button type="button" aria-label={`About ${about}`} popoverTarget={id} onMouseEnter={() => tip.current?.showPopover()} style={{ anchorName: `--${id}` }} className="flex size-4 items-center justify-center text-muted hover:text-text">
        <Icon name="help" size={16} />
      </button>
      <div
        ref={tip}
        id={id}
        popover="auto"
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block" }}
        className="m-0 w-[300px] rounded-lg bg-menu p-4 text-sm text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        <span className="block text-muted">{children}</span>
        <span className="mt-2 block">
          <LearnMore article={article} />
        </span>
      </div>
    </span>
  );
}
