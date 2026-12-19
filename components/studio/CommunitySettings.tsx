"use client";

import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import type { Community, Person } from "@/lib/community";
import { ChannelPicker } from "./EditorParts";

function People({ title, help, people, onChange }: { title: string; help: string; people: Person[]; onChange: (p: Person[]) => void }) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <h4 className="text-[15px]">{title}</h4>
      <p className="mt-1 text-[13px] text-muted">{help}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {people.map((p) => (
          <span key={p.id} className="flex h-8 items-center gap-2 rounded-full bg-chip pr-1 pl-1">
            <Avatar src={p.avatar} name={p.name} size={24} />
            <span className="text-[13px]">{p.name}</span>
            <button onClick={() => onChange(people.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name}`} className="flex size-6 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" size={16} />
            </button>
          </span>
        ))}
        <button onClick={() => setAdding(!adding)} className="h-8 rounded-sm px-2 text-[13px] font-medium text-blue uppercase hover:bg-blue-hover">
          {adding ? "Done" : "Add"}
        </button>
      </div>
      {adding && (
        <div className="mt-3 max-w-[420px]">
          <ChannelPicker
            known={[]}
            onPick={(c) => {
              if (!people.some((p) => p.id === c.id)) onChange([...people, c]);
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function CommunitySettings({ value, onChange }: { value: Community; onChange: (c: Community) => void }) {
  const [words, setWords] = useState(value.blockedWords.join(", "));
  return (
    <section className="max-w-[640px] space-y-8">
      <h3 className="text-base font-medium">Automated filters</h3>
      <People
        title="Moderators"
        help="Moderators can remove comments and live chat messages and hide users from your channel."
        people={value.moderators}
        onChange={(moderators) => onChange({ ...value, moderators })}
      />
      <People title="Approved users" help="Comments from these users won't be held for review." people={value.approved} onChange={(approved) => onChange({ ...value, approved })} />
      <People
        title="Hidden users"
        help="Comments and live chat messages from these users will be hidden from everyone but them."
        people={value.hidden}
        onChange={(hidden) => onChange({ ...value, hidden })}
      />
      <div>
        <h4 className="text-[15px]">Blocked words</h4>
        <p className="mt-1 text-[13px] text-muted">Comments and live chat messages that closely match these words will be held for review. Separate them with commas.</p>
        <textarea
          value={words}
          onChange={(e) => {
            setWords(e.target.value);
            onChange({ ...value, blockedWords: e.target.value.split(/[,\n]/).map((w) => w.trim()).filter(Boolean) });
          }}
          rows={3}
          placeholder="Add words or phrases"
          className="mt-3 w-full resize-y rounded border border-studio-border bg-transparent p-3 text-[15px] outline-none focus:border-blue"
        />
      </div>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={value.blockLinks} onChange={(e) => onChange({ ...value, blockLinks: e.target.checked })} className="mt-1 size-4 accent-[#065fd4]" />
        <span>
          <span className="block text-[15px]">Block links</span>
          <span className="block text-[13px] text-muted">Comments with hashtags and URLs will be held for review, and live chat messages with URLs will be blocked.</span>
        </span>
      </label>
    </section>
  );
}
