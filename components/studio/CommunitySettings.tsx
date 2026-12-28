"use client";

import { useEffect, useId, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { findChannels, type PickChannel } from "@/lib/actions/endscreens";
import type { Community, Person } from "@/lib/community";
import { CHAT_HOLDS, type ChatHold, POST_HOLDS, type PostHold, type UploadDefaults, WAITS } from "@/lib/videoOptions";
import CommentRules from "./CommentRules";
import { Check, Field, Radio } from "./DetailsForm";
import Select from "./Select";
import { input } from "./styles";
import Switch from "./Switch";

type Group = "managers" | "moderators" | "approved" | "hidden";

const GROUPS: [Group, string, string][] = [
  ["managers", "Managing moderators", "They can add and remove standard moderators, manage blocked words, hide users, and hold comments and posts for your review."],
  ["moderators", "Standard moderators", "They can hide users, and hold comments and posts for your review."],
  ["approved", "Approved users", "Comments, posts and live chat messages from these users won't be held for review."],
  ["hidden", "Hidden users", "Comments, posts and live chat messages from these users won't be shown to anyone but them."],
];

function PeopleBox({ label, help, people, onChange }: { label: string; help: string; people: Person[]; onChange: (p: Person[]) => void }) {
  const id = `people${useId().replace(/\W/g, "")}`;
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [found, setFound] = useState<PickChannel[]>([]);

  useEffect(() => {
    if (!text.trim()) return;
    const timer = setTimeout(async () => {
      setFound(await findChannels(text));
      list.current?.showPopover();
    }, 250);
    return () => clearTimeout(timer);
  }, [text]);

  const add = (c: PickChannel) => {
    if (!people.some((p) => p.id === c.id)) onChange([...people, c]);
    setText("");
    setFound([]);
    list.current?.hidePopover();
  };
  const choices = text.trim() ? found.filter((c) => !people.some((p) => p.id === c.id)) : [];

  return (
    <div>
      <div className={`${input} px-3 py-2`} style={{ anchorName: `--${id}` }}>
        <span className="block text-xs text-muted">{label}</span>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {people.map((p) => (
            <span key={p.id} className="flex h-8 max-w-full items-center gap-2 rounded-full bg-chip px-1 text-sm">
              <Avatar src={p.avatar} name={p.name} size={24} />
              <span className="truncate">{p.name}</span>
              <button type="button" onClick={() => onChange(people.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name}`} className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" size={16} />
              </button>
            </span>
          ))}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && choices[0]) add(choices[0]);
              else if (e.key === "Backspace" && !text) onChange(people.slice(0, -1));
            }}
            aria-label={label}
            placeholder={people.length ? "" : "Paste a channel URL or search by name"}
            className="h-8 min-w-24 flex-1 bg-transparent text-base outline-none"
          />
        </div>
      </div>
      <p className="mt-1 px-3 text-xs text-muted">{help}</p>
      <div
        ref={list}
        popover="auto"
        role="listbox"
        aria-label={`Channels for ${label}`}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block" }}
        className="m-0 my-1 max-h-[260px] w-[anchor-size(width)] overflow-y-auto rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {choices.map((c) => (
          <button key={c.id} type="button" role="option" aria-selected={false} onClick={() => add(c)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-hover">
            <Avatar src={c.avatar} name={c.name} size={32} />
            <span className="min-w-0">
              <span className="block truncate text-sm">{c.name}</span>
              <span className="block truncate text-xs text-muted">@{c.handle}</span>
            </span>
          </button>
        ))}
        {!choices.length && <p className="px-4 py-2 text-sm text-muted">No channels found</p>}
      </div>
    </div>
  );
}

export function UserManagement({ value, onChange }: { value: Community; onChange: (c: Community) => void }) {
  return (
    <section>
      <h3 className="text-base font-medium">Automated filters</h3>
      <div className="mt-3 space-y-6">
        {GROUPS.map(([key, label, help]) => (
          <PeopleBox
            key={key}
            label={label}
            help={help}
            people={value[key]}
            onChange={(people) => {
              const added = people.filter((p) => !value[key].includes(p));
              const others = Object.fromEntries(GROUPS.map(([k]) => [k, value[k].filter((p) => !added.some((a) => a.id === p.id))]));
              onChange({ ...value, ...others, [key]: people });
            }}
          />
        ))}
      </div>
    </section>
  );
}

export function ContentControls({
  value,
  defaults,
  onChange,
  onDefaults,
}: {
  value: Community;
  defaults: UploadDefaults;
  onChange: (patch: Partial<Community>) => void;
  onDefaults: (patch: Partial<UploadDefaults>) => void;
}) {
  const [words, setWords] = useState(value.blockedWords.join(", "));
  const setPosts = (patch: Partial<Community["posts"]>) => onChange({ posts: { ...value.posts, ...patch } });
  return (
    <div className="space-y-8">
      <Field title="Comments on new videos and posts" text="Choose who can comment and which comments are held for review. You can change this for each video.">
        <CommentRules value={defaults} onChange={onDefaults} sortable={false} />
      </Field>
      <Field title="Messages in your live chat">
        <Select label="Moderation" value={value.chat} options={(Object.entries(CHAT_HOLDS) as [ChatHold, string[]][]).map(([key, text]) => [key, text.join(" – ")] as const)} onChange={(chat) => onChange({ chat })} />
      </Field>
      <section>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-medium">Posts in your Community</h3>
            <p className="mt-1 text-sm text-muted">Let your subscribers post in your Community. When you turn this off, existing posts are hidden until you turn it back on.</p>
          </div>
          <Switch on={value.posts.on} label="Posts in your Community" onChange={() => setPosts({ on: !value.posts.on })} />
        </div>
        {value.posts.on && (
          <>
            <div className="mt-3">
              {(Object.entries(POST_HOLDS) as [PostHold, string[]][]).map(([key, [label, help]]) => (
                <Radio key={key} checked={value.posts.hold === key} onChange={() => setPosts({ hold: key })} label={label} help={help} />
              ))}
            </div>
            <Select
              className="mt-3 max-w-[340px]"
              label="Minimum subscription time"
              value={String(value.posts.wait)}
              options={WAITS.map(([ms, text]) => [String(ms), text] as const)}
              onChange={(ms) => setPosts({ wait: Number(ms) })}
            />
          </>
        )}
      </section>
      <Field title="Blocked words" text="Comments, live chat messages and posts in your Community with these words are held for review.">
        <label className={`${input} block px-3 py-2`}>
          <span className="block text-xs text-muted">Blocked words</span>
          <textarea
            value={words}
            onChange={(e) => {
              setWords(e.target.value);
              onChange({ blockedWords: e.target.value.split(/[,\n]/).map((w) => w.trim()).filter(Boolean) });
            }}
            rows={3}
            placeholder="Add words and phrases separated by commas"
            className="mt-1 block w-full resize-none bg-transparent text-base outline-none"
          />
        </label>
      </Field>
      <Field title="Link text">
        <Check checked={value.blockLinks} onChange={(blockLinks) => onChange({ blockLinks })} label="Hold comments and viewer posts that contain hashtags and URLs for review" />
      </Field>
    </div>
  );
}
