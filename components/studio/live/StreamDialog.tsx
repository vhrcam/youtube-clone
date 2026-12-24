"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { createStream, editStream } from "@/lib/actions/broadcast";
import { uploadThumbnail } from "@/lib/actions/studio";
import { CATEGORIES } from "@/lib/categories";
import type { ChatWho, RoomStream, StreamForm, StreamSettings, StreamVisibility } from "@/lib/streamTypes";
import { Box, Radio } from "../DetailsForm";

const STEPS = ["Details", "Customization", "Visibility"] as const;

const WHO: [value: ChatWho, label: string, help: string][] = [
  ["anyone", "Anyone", "Everyone can send messages"],
  ["subscribers", "Subscribers", "Only your subscribers can send messages"],
  ["members", "Members", "Only channel members can send messages"],
];

const VISIBILITY: [value: StreamVisibility, label: string, help: string][] = [
  ["private", "Private", "Only you and people you choose can watch your live stream"],
  ["unlisted", "Unlisted", "Anyone with the live stream link can watch your live stream"],
  ["members", "Members only", "Only your channel members can watch your live stream"],
  ["public", "Public", "Everyone can watch your live stream"],
];

const SOURCES: [value: StreamSettings["source"], label: string, help: string][] = [
  ["encoder", "Streaming software", "Use an encoder like OBS to share your screen, games, or several cameras"],
  ["webcam", "Webcam", "Go live from your browser with the camera and microphone on this computer"],
];

export const SLOW = [
  [0, "Off"],
  [5, "5 seconds"],
  [10, "10 seconds"],
  [30, "30 seconds"],
  [60, "1 minute"],
  [120, "2 minutes"],
  [300, "5 minutes"],
] as const;

export const blankStream = (title = ""): StreamForm => ({ title, description: "", category: "People & Blogs", visibility: "public", at: null, who: "anyone", slow: 0, reactions: true });

const formOf = ({ title, description, category, visibility, at, who, slow, reactions }: StreamForm): StreamForm => ({ title, description, category, visibility, at, who, slow, reactions });

function Reuse({ recent, onPick }: { recent: RoomStream[]; onPick: (s: RoomStream) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative ml-auto">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
        Reuse settings
      </button>
      {open && (
        <MenuPanel className="top-10 right-0 max-h-[320px] w-[320px]">
          {recent.map((s) => (
            <button
              key={s.id}
              role="menuitem"
              onClick={() => {
                close();
                onPick(s);
              }}
              className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-hover"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.thumbnail} alt="" className="h-[45px] w-20 shrink-0 rounded object-cover" />
              <span className="min-w-0">
                <span className="line-clamp-2 text-[13px]">{s.title}</span>
                {s.startedAt && <span className="block text-xs text-muted">{new Date(s.startedAt).toLocaleDateString("en-US", { dateStyle: "medium" })}</span>}
              </span>
            </button>
          ))}
        </MenuPanel>
      )}
    </div>
  );
}

function localInput(ms: number) {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function StreamDialog({
  id,
  source = "encoder",
  schedule = false,
  initial,
  recent = [],
  thumbnail,
  members,
  onClose,
  onDone,
}: {
  id?: string;
  source?: StreamSettings["source"];
  schedule?: boolean;
  initial: StreamForm;
  recent?: RoomStream[];
  thumbnail?: string;
  members: boolean;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const [form, setForm] = useState(() => ({ ...formOf(initial), ...(schedule ? { at: Math.ceil((Date.now() + 3_600_000) / 900_000) * 900_000 } : {}) }));
  const [kind, setKind] = useState(source);
  const [step, setStep] = useState<(typeof STEPS)[number]>("Details");
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const at = STEPS.indexOf(step);
  const editing = Boolean(id);
  const name = editing ? "Edit stream" : schedule ? "Schedule stream" : "Create stream";
  const set = <K extends keyof StreamForm>(key: K, value: StreamForm[K]) => setForm({ ...form, [key]: value });
  const shown = picked?.url ?? thumbnail;

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const save = async () => {
    setBusy(true);
    const result = id ? await editStream(id, form) : await createStream(kind, form);
    if ("error" in result) {
      setBusy(false);
      return setError(result.error);
    }
    const target = id ?? ("id" in result ? result.id : "");
    if (picked) {
      const data = new FormData();
      data.set("file", picked.file);
      const uploaded = await uploadThumbnail(target, data);
      if ("error" in uploaded && uploaded.error) toast(uploaded.error);
    }
    setBusy(false);
    onDone(target);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
      <div role="dialog" aria-label={name} className="flex h-[720px] max-h-full w-[760px] max-w-full flex-col rounded-xl bg-studio-card shadow-2xl">
        <div className="flex items-center gap-2 border-b border-studio-border py-3 pr-3 pl-6">
          <h2 className="mr-auto text-xl font-medium">{name}</h2>
          {!editing && recent.length > 0 && (
            <Reuse
              recent={recent}
              onPick={(s) => {
                setForm({ ...formOf(s), at: form.at });
                if (schedule) setKind(s.settings.source);
              }}
            />
          )}
          <button onClick={onClose} aria-label="Close" className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="flex border-b border-studio-border px-6 text-[15px]" role="tablist">
          {STEPS.map((label, i) => (
            <button
              key={label}
              role="tab"
              aria-selected={step === label}
              disabled={i > 0 && !form.title.trim()}
              onClick={() => setStep(label)}
              className={`mr-8 h-12 border-b-2 font-medium disabled:opacity-40 ${step === label ? "border-text" : "border-transparent text-muted hover:text-text"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {step === "Details" && (
            <>
              {schedule && (
                <section>
                  <h3 className="mb-1 text-[15px] font-medium">How do you want to stream?</h3>
                  {SOURCES.map(([value, label, help]) => (
                    <Radio key={value} checked={kind === value} onChange={() => setKind(value)} label={label} help={help} />
                  ))}
                </section>
              )}
              <Box label="Title (required)" count={form.title.length} max={100}>
                <input autoFocus={!schedule} value={form.title} onChange={(e) => set("title", e.target.value.slice(0, 100))} placeholder="Add a title that describes your stream" className="mt-1 w-full bg-transparent text-[15px] outline-none" />
              </Box>
              <Box label="Description" count={form.description.length} max={5000}>
                <textarea value={form.description} onChange={(e) => set("description", e.target.value.slice(0, 5000))} rows={5} placeholder="Tell viewers more about your stream" className="mt-1 w-full resize-y bg-transparent text-[15px] outline-none" />
              </Box>
              <section>
                <h3 className="text-[15px] font-medium">Thumbnail</h3>
                <p className="mt-1 text-[13px] text-muted">Select or upload a picture that represents your stream. A good thumbnail stands out and draws viewers&apos; attention.</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => file.current?.click()} className="flex h-[84px] w-[150px] flex-col items-center justify-center gap-1 rounded border border-dashed border-studio-border text-[11px] text-muted hover:bg-hover">
                    <Icon name="cloudUpload" size={20} />
                    Upload thumbnail
                  </button>
                  {shown && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={shown} alt="" className="h-[84px] w-[150px] rounded object-cover" />
                  )}
                  <input
                    ref={file}
                    type="file"
                    hidden
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPicked({ file: f, url: URL.createObjectURL(f) });
                      e.target.value = "";
                    }}
                  />
                </div>
              </section>
              <Box label="Category">
                <select value={form.category} onChange={(e) => set("category", e.target.value)} className="mt-1 w-full bg-transparent text-[15px] outline-none">
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-studio-card">
                      {c}
                    </option>
                  ))}
                </select>
              </Box>
            </>
          )}
          {step === "Customization" && (
            <>
              <section>
                <h3 className="text-[15px] font-medium">Participant modes</h3>
                <p className="mt-1 mb-2 text-[13px] text-muted">Choose who can send messages in your live chat</p>
                {WHO.filter(([value]) => value !== "members" || members).map(([value, label, help]) => (
                  <Radio key={value} checked={form.who === value} onChange={() => set("who", value)} label={label} help={help} />
                ))}
              </section>
              <section>
                <h3 className="text-[15px] font-medium">Slow mode</h3>
                <p className="mt-1 mb-3 text-[13px] text-muted">Limit how often each viewer can send a message</p>
                <Box label="Time between messages">
                  <select value={form.slow} onChange={(e) => set("slow", Number(e.target.value))} className="mt-1 w-full bg-transparent text-[15px] outline-none">
                    {SLOW.map(([n, label]) => (
                      <option key={n} value={n} className="bg-studio-card">
                        {label}
                      </option>
                    ))}
                  </select>
                </Box>
              </section>
              <section>
                <h3 className="mb-2 text-[15px] font-medium">Reactions</h3>
                <label className="flex cursor-pointer items-start gap-3 text-[15px]">
                  <input type="checkbox" checked={form.reactions} onChange={(e) => set("reactions", e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-blue" />
                  <span>
                    Live reactions
                    <span className="block text-[13px] text-muted">Viewers can react to moments in your stream. Reactions are anonymous</span>
                  </span>
                </label>
              </section>
            </>
          )}
          {step === "Visibility" && (
            <>
              <section>
                <h3 className="text-[15px] font-medium">Visibility</h3>
                <p className="mt-1 mb-2 text-[13px] text-muted">Choose when to stream and who can see it</p>
                {VISIBILITY.filter(([value]) => value !== "members" || members).map(([value, label, help]) => (
                  <Radio key={value} checked={form.visibility === value} onChange={() => set("visibility", value)} label={label} help={help} />
                ))}
              </section>
              {form.at !== null && (
                <section>
                  <h3 className="mb-3 text-[15px] font-medium">Schedule</h3>
                  <Box label="Date and time">
                    <input type="datetime-local" value={localInput(form.at)} onChange={(e) => set("at", new Date(e.target.value).getTime() || form.at)} className="mt-1 w-full bg-transparent text-[15px] outline-none [color-scheme:light_dark]" />
                  </Box>
                </section>
              )}
            </>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-studio-border px-6 py-3">
          {error && <p className="mr-auto text-sm text-[#cc0000]">{error}</p>}
          {!editing && at > 0 && (
            <button onClick={() => setStep(STEPS[at - 1])} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
              Back
            </button>
          )}
          {editing || at === STEPS.length - 1 ? (
            <button disabled={busy || !form.title.trim()} onClick={save} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f]">
              {editing ? "Save" : schedule ? "Done" : "Create stream"}
            </button>
          ) : (
            <button disabled={!form.title.trim()} onClick={() => setStep(STEPS[at + 1])} className="h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f]">
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
