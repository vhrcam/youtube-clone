"use client";

import { useEffect, useId, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuItem } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { bulkEdit, bulkPlaylists } from "@/lib/actions/bulk";
import { type Details, loadVideoPlaylists } from "@/lib/actions/studio";
import { type BulkChange, TAG_MODES, TEXT_MODES } from "@/lib/bulkTypes";
import { CATEGORIES } from "@/lib/categories";
import { LANGUAGES } from "@/lib/languages";
import { CERTIFICATES, REMIXES } from "@/lib/videoOptions";
import { PlaylistPicker, type PlaylistRow } from "./PlaylistsField";
import Select from "./Select";
import StudioDialog from "./StudioDialog";
import { input, primary, secondary } from "./styles";
import TagsInput from "./TagsInput";

type Pairs = readonly (readonly [string, string])[];
type Choice = { label: string; options: Pairs; change: (value: string) => BulkChange };

const pairs = (map: Record<string, string>) => Object.entries(map);
const onOff = (on: string, off: string): Pairs => [
  ["on", on],
  ["off", off],
];
const details = (values: (v: string) => Partial<Details>) => (v: string): BulkChange => ({ kind: "details", values: values(v) });

const CHOICES: Record<string, Choice> = {
  visibility: { label: "Visibility", options: pairs({ public: "Public", unlisted: "Unlisted", private: "Private" }), change: details((v) => ({ visibility: v as Details["visibility"], scheduledAt: null })) },
  monetization: { label: "Monetization", options: onOff("On", "Off"), change: (v) => ({ kind: "ads", values: { on: v === "on" } }) },
  ads: { label: "Ad settings", options: onOff("Place ads during video (mid-roll)", "Don't place ads during video"), change: (v) => ({ kind: "ads", values: { auto: v === "on", slots: [], manual: [] } }) },
  audience: { label: "Audience", options: onOff("Made for kids", "Not made for kids"), change: details((v) => (v === "on" ? { madeForKids: true, ageRestricted: false } : { madeForKids: false })) },
  certificate: { label: "Caption certificate", options: [["", "None"], ...pairs(CERTIFICATES)], change: details((v) => ({ captionCert: v || null })) },
  category: { label: "Category", options: CATEGORIES.map((c) => [c, c] as const), change: details((v) => ({ category: v })) },
  comments: {
    label: "Comments",
    options: pairs({ on: "On", hold_some: "On, basic moderation", hold_strict: "On, strict moderation", hold_all: "On, hold all", paused: "Pause", off: "Off" }),
    change: details((v) => ({ comments: v as Details["comments"] })),
  },
  embedding: { label: "Embedding", options: onOff("Allow", "Don't allow"), change: details((v) => ({ embeddable: v === "on" })) },
  license: { label: "License", options: pairs({ youtube: "Standard YouTube License", cc: "Creative Commons - Attribution" }), change: details((v) => ({ license: v as Details["license"] })) },
  sampling: { label: "Shorts sampling", options: pairs(REMIXES), change: details((v) => ({ remix: v as Details["remix"] })) },
  ratings: { label: "User ratings", options: onOff("Show how many viewers like this video", "Don't show"), change: details((v) => ({ showLikes: v === "on" })) },
  language: { label: "Video language", options: LANGUAGES, change: details((v) => ({ language: v })) },
};
const LABELS: Record<string, string> = { title: "Title", description: "Description", tags: "Tags", date: "Recording date", ...Object.fromEntries(Object.entries(CHOICES).map(([key, c]) => [key, c.label])) };
const FIELDS = ["title", "description", "tags", "visibility", "monetization", "ads", "audience", "certificate", "category", "comments", "embedding", "license", "date", "sampling", "ratings", "language"];

const drop = "flex h-9 shrink-0 items-center gap-1 rounded-full pr-2 pl-4 text-sm font-medium hover:bg-hover";

function Menu({ label, children }: { label: string; children: React.ReactNode }) {
  const id = `bulk${useId().replace(/\W/g, "")}`;
  return (
    <>
      <button type="button" popoverTarget={id} style={{ anchorName: `--${id}` }} className={drop}>
        {label}
        <Icon name="chevronDown" size={20} />
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        onClick={(e) => e.currentTarget.hidePopover()}
        style={{ positionAnchor: `--${id}`, positionArea: "bottom span-right", positionTryFallbacks: "flip-block" }}
        className="m-0 my-1 max-h-[min(480px,60vh)] w-[220px] overflow-y-auto rounded-lg bg-menu py-2 text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        {children}
      </div>
    </>
  );
}

function Editor({ field, ids, onCancel, onSaved }: { field: string; ids: string[]; onCancel: () => void; onSaved: () => void }) {
  const [mode, setMode] = useState(field === "tags" ? "add" : "replace");
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [value, setValue] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const words = field === "title" || field === "description";
  const change: BulkChange | null = words
    ? (mode === "find" ? find : text || (field === "description" && mode === "replace"))
      ? { kind: "text", field, mode: mode as keyof typeof TEXT_MODES, text, find }
      : null
    : field === "tags"
      ? tags.length || mode === "replace"
        ? { kind: "tags", mode: mode as keyof typeof TAG_MODES, tags }
        : null
      : field === "date"
        ? { kind: "details", values: { recordedOn: text || null } }
        : value == null
          ? null
          : CHOICES[field].change(value);
  const count = `${ids.length} video${ids.length === 1 ? "" : "s"}`;
  const save = async () => {
    setBusy(true);
    const { error } = await bulkEdit(ids, change!);
    toast(error ?? `${count} updated`);
    onSaved();
  };
  const line = `${input} flex min-h-12 min-w-0 flex-1 items-center px-3`;
  return (
    <div className="flex flex-wrap items-start gap-3 border-t border-studio-border py-3">
      <span className="flex h-12 shrink-0 items-center pr-2 text-base font-medium">{LABELS[field]}</span>
      {(words || field === "tags") && <Select className="w-[200px] shrink-0" name={`Change ${LABELS[field].toLowerCase()}`} value={mode} options={pairs(words ? TEXT_MODES : TAG_MODES)} onChange={setMode} />}
      {words && (
        <div className="flex min-w-[240px] flex-1 gap-3">
          {mode === "find" && (
            <label className={line}>
              <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find" aria-label="Find" className="w-full bg-transparent text-base outline-none" />
            </label>
          )}
          <label className={line}>
            {field === "title" ? (
              <input value={text} maxLength={100} onChange={(e) => setText(e.target.value)} placeholder={mode === "find" ? "Replace with" : "Title"} aria-label="New text" className="w-full bg-transparent text-base outline-none" />
            ) : (
              <textarea value={text} maxLength={5000} rows={3} onChange={(e) => setText(e.target.value)} placeholder={mode === "find" ? "Replace with" : "Description"} aria-label="New text" className="my-2.5 w-full resize-none bg-transparent text-base outline-none" />
            )}
          </label>
        </div>
      )}
      {field === "tags" && (
        <div className="min-w-[240px] flex-1">
          <TagsInput value={tags} onChange={setTags} />
        </div>
      )}
      {field === "date" && (
        <label className={`${line} max-w-[240px]`}>
          <input type="date" value={text} onChange={(e) => setText(e.target.value)} aria-label="Recording date" className="w-full bg-transparent text-base outline-none" />
        </label>
      )}
      {field in CHOICES && <Select className="w-[360px] max-w-full" name={LABELS[field]} value={value ?? "none"} options={CHOICES[field].options} onChange={setValue} />}
      <span className="ml-auto flex h-12 items-center gap-2">
        <button type="button" onClick={onCancel} className={secondary}>
          Cancel
        </button>
        <button type="button" disabled={!change} onClick={() => setConfirm(true)} className={primary}>
          Update videos
        </button>
      </span>
      {confirm && (
        <StudioDialog
          title={`Update ${count}?`}
          onClose={() => setConfirm(false)}
          actions={
            <>
              <button type="button" onClick={() => setConfirm(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={!sure || busy} onClick={save} className={primary}>
                Update videos
              </button>
            </>
          }
        >
          <p className="text-sm text-muted">{`This changes the ${LABELS[field].toLowerCase()} of ${count} and can't be undone.`}</p>
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="mt-px size-[18px] shrink-0 accent-text" />
            I understand the consequences of my action
          </label>
        </StudioDialog>
      )}
    </div>
  );
}

export default function BulkBar({ ids, partner, canDelete, onDelete, onClear, onSaved }: { ids: string[]; partner: boolean; canDelete: boolean; onDelete: () => void; onClear: () => void; onSaved: () => void }) {
  const lists = `lists${useId().replace(/\W/g, "")}`;
  const [field, setField] = useState<string | null>(null);
  const [rows, setRows] = useState<PlaylistRow[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    loadVideoPlaylists("").then(setRows, () => {});
  }, []);
  return (
    <div className="-mx-8 bg-chip px-8">
      <div className="flex h-14 items-center gap-1 text-sm">
        <span className="mr-3 shrink-0 font-medium">{`${ids.length} selected`}</span>
        <Menu label="Edit">
          {FIELDS.filter((key) => partner || (key !== "monetization" && key !== "ads")).map((key) => (
            <MenuItem key={key} onClick={() => setField(key)}>
              {LABELS[key]}
            </MenuItem>
          ))}
        </Menu>
        <button type="button" disabled={!rows} popoverTarget={lists} style={{ anchorName: `--${lists}` }} className={drop}>
          Add to playlist
          <Icon name="chevronDown" size={20} />
        </button>
        <PlaylistPicker
          id={lists}
          rows={rows}
          picked={picked}
          onChange={setPicked}
          onMade={(row) => setRows([row, ...(rows ?? [])])}
          onDone={async () => {
            if (!picked.length) return;
            await bulkPlaylists(ids, picked);
            toast(`Added to ${picked.length === 1 ? rows?.find((r) => r.id === picked[0])?.title : `${picked.length} playlists`}`);
            onSaved();
          }}
        />
        {canDelete && (
          <Menu label="More actions">
            <MenuItem icon={<Icon name="trash" />} onClick={onDelete}>
              Delete forever
            </MenuItem>
          </Menu>
        )}
        <button type="button" aria-label="Clear selection" title="Clear selection" onClick={onClear} className="-mr-2 ml-auto flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      {field && <Editor key={field} field={field} ids={ids} onCancel={() => setField(null)} onSaved={onSaved} />}
    </div>
  );
}
