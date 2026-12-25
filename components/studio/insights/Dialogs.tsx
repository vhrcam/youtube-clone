"use client";

import { useState, useTransition } from "react";
import StudioDialog, { blueButton, textButton } from "@/components/studio/StudioDialog";
import { toast } from "@/components/Toast";
import { deleteGroup, saveGroup, saveReport } from "@/lib/actions/insights";
import type { Group, Video } from "./Pickers";

const field = "h-11 w-full rounded-sm border border-studio-border bg-transparent px-3 text-[15px] outline-none focus:border-blue";

export function SaveDialog({ suggested, query, onClose }: { suggested: string; query: string; onClose: () => void }) {
  const [name, setName] = useState(suggested);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const result = await saveReport(name, query);
      if ("error" in result) return setError(result.error ?? null);
      toast("Report saved");
      onClose();
    });
  return (
    <StudioDialog
      title="Save report"
      width={440}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={textButton}>
            Cancel
          </button>
          <button type="button" onClick={save} disabled={pending || !name.trim()} className={blueButton}>
            Save
          </button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={100} aria-label="Report name" placeholder="Report name" className={field} />
      </form>
      <p className="mt-2 text-xs text-muted">{error ?? "The dates, filters and metrics you picked are saved with it."}</p>
    </StudioDialog>
  );
}

export function GroupDialog({ group, videos, onClose, onSaved, onDeleted }: { group: Group | null; videos: Video[]; onClose: () => void; onSaved: (id: string) => void; onDeleted: (id: string) => void }) {
  const [name, setName] = useState(group?.name ?? "");
  const [picked, setPicked] = useState(new Set(group?.videos));
  const [q, setQ] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const shown = videos.filter((v) => v.title.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  return (
    <StudioDialog
      title={group ? "Edit group" : "Create new group"}
      width={600}
      scroll
      onClose={onClose}
      actions={
        <>
          {group && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                sure
                  ? start(async () => {
                      await deleteGroup(group.id);
                      toast("Group deleted");
                      onDeleted(group.id);
                    })
                  : setSure(true)
              }
              className={`${textButton} mr-auto text-[#cc0000] dark:text-[#ff8983]`}
            >
              {sure ? "Delete this group?" : "Delete"}
            </button>
          )}
          <button type="button" onClick={onClose} className={textButton}>
            Cancel
          </button>
          <button
            type="button"
            disabled={pending || !name.trim() || !picked.size}
            onClick={() =>
              start(async () => {
                const result = await saveGroup(group?.id ?? null, name, [...picked]);
                if ("error" in result) return setError(result.error ?? null);
                toast(group ? "Group saved" : "Group created");
                onSaved(result.id);
              })
            }
            className={blueButton}
          >
            Save
          </button>
        </>
      }
    >
      <input autoFocus={!group} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="Group name" aria-label="Group name" className={field} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your videos" aria-label="Search your videos" className={`${field} mt-3`} />
      <p className="mt-3 text-xs text-muted" role={error ? "alert" : undefined}>
        {error ?? `${picked.size} selected`}
      </p>
      <div className="mt-1 h-[300px] overflow-y-auto border-y border-studio-border">
        {shown.map((v) => (
          <label key={v.id} className="flex cursor-pointer items-center gap-3 px-1 py-2 text-sm hover:bg-hover">
            <input type="checkbox" checked={picked.has(v.id)} onChange={() => toggle(v.id)} className="size-[18px] shrink-0 accent-blue" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.thumbnail} alt="" className={`h-9 shrink-0 rounded-sm object-cover ${v.short ? "w-5" : "w-16"}`} />
            <span className="line-clamp-2 min-w-0">{v.title}</span>
          </label>
        ))}
        {!shown.length && <p className="py-10 text-center text-sm text-muted">No videos found</p>}
      </div>
    </StudioDialog>
  );
}
