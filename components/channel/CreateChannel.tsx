"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import { useEscape } from "@/components/useEscape";
import { checkHandle, createChannel, suggestChannel } from "@/lib/actions/channel";
import type { ChannelRef } from "@/lib/session";

type Request = { extra: boolean; resolve: (channel: ChannelRef | null) => void };

export function openCreateChannel(extra = false): Promise<ChannelRef | null> {
  return new Promise((resolve) => window.dispatchEvent(new CustomEvent<Request>("yt:create-channel", { detail: { extra, resolve } })));
}

function Field({ label, value, onChange, prefix, error }: { label: string; value: string; onChange: (v: string) => void; prefix?: string; error?: string | null }) {
  return (
    <label className="block">
      <span
        className={`flex h-14 items-center rounded border px-3 focus-within:border-2 focus-within:px-[11px] ${
          error ? "border-[#cc0000]" : "border-input-border focus-within:border-[#065fd4] dark:focus-within:border-[#3ea6ff]"
        }`}
      >
        <span className="flex flex-1 flex-col">
          <span className={`text-xs ${error ? "text-[#cc0000]" : "text-muted"}`}>{label}</span>
          <span className="flex text-base">
            {prefix && <span className="text-muted">{prefix}</span>}
            <input value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" />
          </span>
        </span>
      </span>
      {error && <span className="mt-1 block text-xs text-[#cc0000]">{error}</span>}
    </label>
  );
}

function Dialog({ extra, onDone }: { extra: boolean; onDone: (channel: ChannelRef | null) => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleError, setHandleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  useEscape(() => onDone(null));

  useEffect(() => {
    if (extra) return;
    suggestChannel().then((s) => {
      if (!s) return;
      setName(s.name);
      setHandle(s.handle);
    });
  }, [extra]);

  useEffect(() => {
    if (!handle) return;
    const timer = setTimeout(() => checkHandle(handle, extra).then(setHandleError), 300);
    return () => clearTimeout(timer);
  }, [handle, extra]);

  const submit = () =>
    start(async () => {
      const form = new FormData();
      form.set("name", name);
      form.set("handle", handle);
      if (picture) form.set("avatar", picture.file);
      const result = await createChannel(form, extra);
      if ("error" in result) return setError(result.error);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the other channel's pages kept in memory
      if (extra) return location.assign(`/@${result.channel.handle}`);
      router.refresh();
      onDone(result.channel);
    });

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onClick={() => onDone(null)}>
      <div role="dialog" aria-label="How you'll appear" className="w-[600px] max-w-full rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
        <h2 className="px-6 pt-6 text-xl leading-7 font-bold">How you&apos;ll appear</h2>
        {extra && <p className="px-6 pt-1 text-sm text-muted">This channel keeps its own subscriptions, history and settings.</p>}
        <div className="flex flex-col items-center px-6 pt-6">
          <Avatar src={picture?.url ?? null} name={name || "?"} size={120} />
          <button type="button" onClick={() => fileInput.current?.click()} className="mt-3 h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
            Select picture
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setPicture({ file, url: URL.createObjectURL(file) });
            }}
          />
        </div>
        <div className="space-y-4 px-6 pt-4">
          <Field label="Name" value={name} onChange={setName} />
          <Field label="Handle" value={handle} onChange={(v) => setHandle(v.replace(/^@/, "").replace(/\s/g, ""))} prefix="@" error={handleError} />
          <p className="text-xs leading-[18px] text-muted">
            By clicking Create channel you agree to YouTube&apos;s Terms of Service. Changes made to your name and profile picture are visible only on YouTube and not other
            Google services.{" "}
            <a href="https://support.google.com/youtube/answer/1646861" target="_blank" rel="noreferrer" className="text-blue">
              Learn more
            </a>
          </p>
          {error && <p className="text-sm text-[#cc0000]">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
          <button type="button" onClick={() => onDone(null)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
            Cancel
          </button>
          <button
            type="button"
            disabled={pending || !name.trim() || !handle || Boolean(handleError)}
            onClick={submit}
            className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent"
          >
            Create channel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CreateChannelHost() {
  const [request, setRequest] = useState<Request | null>(null);

  useEffect(() => {
    const open = (e: Event) => setRequest((e as CustomEvent<Request>).detail);
    window.addEventListener("yt:create-channel", open);
    return () => window.removeEventListener("yt:create-channel", open);
  }, []);

  if (!request) return null;
  return (
    <Dialog
      extra={request.extra}
      onDone={(channel) => {
        request.resolve(channel);
        setRequest(null);
      }}
    />
  );
}
