"use client";

import { Fragment, type ReactNode } from "react";
import Avatar from "@/components/Avatar";
import { MENTION, TYPED_MENTION } from "@/lib/handles";
import { leave } from "@/lib/leave";

type Person = { id: string; handle: string; name: string; avatar: string | null };

function mentionText(text: string, handle: string | null | undefined): ReactNode {
  if (!handle || !text.toLowerCase().includes(`@${handle.toLowerCase()}`)) return text;
  return text.split(MENTION).map((part, i) =>
    i % 2 && part.slice(1).toLowerCase() === handle.toLowerCase() ? (
      <mark key={i} className="rounded-sm bg-[#ff5722] px-1 text-white">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export const chatText = (text: string, handle?: string | null): ReactNode =>
  text.split(/(https?:\/\/\S+)/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={leave(part, "live_chat")} target="_blank" rel="nofollow" className="break-words text-blue">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{mentionText(part, handle)}</Fragment>
    ),
  );

export function mentionQuery(text: string, caret: number) {
  const word = TYPED_MENTION.exec(text.slice(0, caret));
  return word ? { query: word[1].toLowerCase(), from: caret - word[1].length } : null;
}

export function matchPeople(people: Person[], query: string, selfId: string | null) {
  return people.filter((p) => p.id !== selfId && (p.handle.toLowerCase().startsWith(query) || p.name.toLowerCase().startsWith(query))).slice(0, 5);
}

export function MentionList({ people, active, onPick }: { people: Person[]; active: number; onPick: (p: Person) => void }) {
  return (
    <div role="listbox" aria-label="Mention someone" className="absolute inset-x-0 bottom-full z-20 border-t border-divider bg-bg py-2">
      {people.map((p, i) => (
        <button
          key={p.id}
          type="button"
          role="option"
          aria-selected={i === active}
          className={`flex w-full items-center gap-4 px-6 py-1.5 text-left text-[13px] leading-4 hover:bg-hover ${i === active ? "bg-hover" : ""}`}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => onPick(p)}
        >
          <Avatar src={p.avatar} name={p.name} size={24} />
          <span translate="no" className="truncate font-medium">@{p.handle}</span>
          <span translate="no" className="truncate text-muted">{p.name}</span>
        </button>
      ))}
    </div>
  );
}
