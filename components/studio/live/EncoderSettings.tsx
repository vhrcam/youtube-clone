"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { newStreamKey, replaceStreamKey } from "@/lib/actions/broadcast";
import { LATENCIES, type Latency, type StreamKey, type StreamSettings } from "@/lib/streamTypes";
import { useCan } from "../Access";
import { Radio } from "../DetailsForm";

const action = "h-9 shrink-0 rounded-sm px-3 text-[13px] font-medium text-blue uppercase hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent";

const copy = (text: string, what: string) => {
  void navigator.clipboard.writeText(text);
  toast(`${what} copied to clipboard`);
};

export function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <div className="rounded border border-studio-border px-3 pt-2 pb-1 focus-within:border-blue">
      <p className="text-xs text-muted">{label}</p>
      <div className="flex items-center">{children}</div>
      {help && <p className="pb-1 text-xs text-muted">{help}</p>}
    </div>
  );
}

export function Toggle({ label, help, on, disabled, onChange }: { label: string; help?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={`flex items-center justify-between gap-4 py-2 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <span>
        <span className="block text-[15px]">{label}</span>
        {help && <span className="block text-[13px] text-muted">{help}</span>}
      </span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <span aria-hidden className={`relative h-3.5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-blue/50" : "bg-text/30"}`}>
        <span className={`absolute -top-[3px] size-5 rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.4)] transition-transform ${on ? "translate-x-4 bg-blue" : "bg-white dark:bg-[#bdbdbd]"}`} />
      </span>
    </label>
  );
}

export function LatencyPick({ value, disabled, live = disabled, onChange }: { value: Latency; disabled: boolean; live?: boolean; onChange: (v: Latency) => void }) {
  return (
    <section>
      <h3 className="text-[15px] font-medium">Stream latency</h3>
      <fieldset disabled={disabled} className="mt-2 disabled:opacity-50">
        {(Object.keys(LATENCIES) as Latency[]).map((key) => (
          <Radio key={key} checked={value === key} onChange={() => onChange(key)} label={LATENCIES[key].label} help={LATENCIES[key].detail} />
        ))}
      </fieldset>
      {live && <p className="mt-1 text-[13px] text-muted">You can&apos;t change latency during a live stream</p>}
    </section>
  );
}

function StreamKeys({ keys: initial, selected, started, onSelect }: { keys: StreamKey[]; selected: string | null; started: boolean; onSelect: (id: string) => void }) {
  const canReset = useCan("manage");
  const [keys, setKeys] = useState(initial);
  const [shown, setShown] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [asking, setAsking] = useState(false);
  const current = keys.find((k) => k.id === selected) ?? keys[0];

  const add = async () => {
    const key = await newStreamKey(name);
    setKeys([...keys, key]);
    setNaming(false);
    setName("");
    onSelect(key.id);
    toast("Stream key created");
  };

  const reset = async () => {
    setAsking(false);
    const key = await replaceStreamKey(current.id);
    if (!key) return;
    setKeys(keys.map((k) => (k.id === current.id ? { ...k, key } : k)));
    toast("Stream key reset. Paste the new key into your encoder.");
  };

  return (
    <>
      <Field label="Select stream key">
        <select
          value={naming ? "new" : current.id}
          disabled={started}
          onChange={(e) => {
            setNaming(e.target.value === "new");
            if (e.target.value !== "new") onSelect(e.target.value);
          }}
          className="h-9 w-full bg-transparent text-[15px] outline-none disabled:opacity-50"
        >
          {keys.map((k) => (
            <option key={k.id} value={k.id} className="bg-studio-card">
              {k.name} (RTMP, Variable)
            </option>
          ))}
          <option value="new" className="bg-studio-card">
            Create new stream key
          </option>
        </select>
      </Field>
      {naming && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
          className="space-y-2 rounded border border-studio-border p-3"
        >
          <input autoFocus value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Name your stream key" className="h-9 w-full rounded border border-studio-border bg-transparent px-2 text-[15px] outline-none focus:border-blue" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNaming(false)} className="h-9 rounded-sm px-3 text-[13px] font-medium uppercase hover:bg-hover">
              Cancel
            </button>
            <button disabled={!name.trim()} className="h-9 rounded-sm bg-blue px-3 text-[13px] font-medium text-white uppercase disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f]">
              Create
            </button>
          </div>
        </form>
      )}
      <Field label="Stream key (paste in encoder)" help="Anyone with this key can stream to your channel">
        <input readOnly aria-label="Stream key" type={shown ? "text" : "password"} autoComplete="off" value={current.key} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
        <button onClick={() => setShown(!shown)} className={action}>
          {shown ? "Hide" : "Reveal"}
        </button>
        {canReset && (
          <button disabled={started} onClick={() => setAsking(true)} className={action}>
            Reset
          </button>
        )}
        <button onClick={() => copy(current.key, "Stream key")} className={action}>
          Copy
        </button>
      </Field>
      {asking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
          <div role="dialog" aria-label="Reset stream key" className="w-[440px] max-w-full rounded-xl bg-studio-card p-6 shadow-2xl">
            <h2 className="flex items-center gap-2 text-xl font-medium">
              <Icon name="lock" />
              Reset stream key?
            </h2>
            <p className="mt-3 text-[15px] text-muted">Your current key will stop working and any encoder using it will be disconnected. You&apos;ll need to paste the new key into your encoder.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setAsking(false)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                Cancel
              </button>
              <button onClick={reset} className="h-9 rounded-sm px-4 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function EncoderSettings({
  keys,
  port,
  settings,
  started,
  onChange,
}: {
  keys: StreamKey[];
  port: number | null;
  settings: StreamSettings;
  started: boolean;
  onChange: (patch: Partial<StreamSettings>) => void;
}) {
  const canEdit = useCan("edit");
  const host = useSyncExternalStore(
    () => () => {},
    () => location.hostname,
    () => "localhost",
  );
  const url = `rtmp://${host}${port && port !== 1935 ? `:${port}` : ""}/live2`;

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
      <section className="space-y-3">
        <h3 className="text-[15px] font-medium">Stream key</h3>
        {port === null && <p className="rounded bg-[#cc0000]/10 px-3 py-2 text-[13px] text-[#cc0000] dark:text-[#ff4e45]">Encoders can&apos;t connect right now because another program is using the streaming port.</p>}
        {canEdit ? (
          <StreamKeys keys={keys} selected={settings.key} started={started} onSelect={(key) => onChange({ key })} />
        ) : (
          <p className="text-[13px] text-muted">Your role can&apos;t see the stream key.</p>
        )}
        <Field label="Stream URL">
          <input readOnly aria-label="Stream URL" value={url} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          <button onClick={() => copy(url, "Stream URL")} className={action}>
            Copy
          </button>
        </Field>
      </section>
      <div className="space-y-8">
        <LatencyPick value={settings.latency} disabled={started || !canEdit} live={started} onChange={(latency) => onChange({ latency })} />
        <section>
          <h3 className="mb-1 text-[15px] font-medium">Additional settings</h3>
          <Toggle label="Enable Auto-start" help="Go live as soon as your encoder starts sending video" on={settings.autoStart} disabled={started || !canEdit} onChange={(autoStart) => onChange({ autoStart })} />
          <Toggle label="Enable Auto-stop" help="End the stream about a minute after your encoder stops" on={settings.autoStop} disabled={!canEdit} onChange={(autoStop) => onChange({ autoStop })} />
          <Toggle label="Enable DVR" help="Let viewers pause, rewind, and continue during your stream" on={settings.dvr} disabled={!canEdit} onChange={(dvr) => onChange({ dvr })} />
          <Toggle label="Unlist live replay once stream ends" on={settings.unlist} disabled={!canEdit} onChange={(unlist) => onChange({ unlist })} />
        </section>
      </div>
    </div>
  );
}
