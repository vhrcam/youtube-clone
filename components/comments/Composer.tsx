"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { useDismiss } from "@/components/Menu";
import { EmojiPicker } from "@/components/watch/emoji";
import { EmojiIcon } from "@/components/watch/icons";
import Modal from "@/components/watch/Modal";
import { mayOffend } from "@/lib/risky";
import { useComments } from "./context";

type Props = {
  size: 36 | 24;
  placeholder?: string;
  submit: string;
  initial?: string;
  autoFocus?: boolean;
  avatar?: boolean;
  onCancel?: () => void;
  onSubmit: (text: string) => Promise<boolean>;
};

function Anonymous() {
  return (
    <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-full bg-[#a8c7fa]">
      <svg viewBox="0 0 24 24" className="mt-1.5 size-6 fill-[#4a7fe0]" aria-hidden>
        <circle cx="12" cy="7" r="4.5" />
        <path d="M3 22c0-5 4-8.5 9-8.5s9 3.5 9 8.5Z" />
      </svg>
    </span>
  );
}

export default function Composer({ size, placeholder, submit, initial = "", autoFocus = false, avatar = true, onCancel, onSubmit }: Props) {
  const env = useComments();
  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(autoFocus);
  const [pending, setPending] = useState(false);
  const [picker, setPicker] = useState(false);
  const [reminder, setReminder] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const closePicker = useCallback(() => setPicker(false), []);
  const pickerRef = useDismiss<HTMLDivElement>(picker, closePicker);

  const insert = (code: string) => {
    const el = area.current;
    const at = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? at;
    setText((text.slice(0, at) + code + text.slice(end)).slice(0, 10000));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + code.length, at + code.length);
    });
  };

  useLayoutEffect(() => {
    const el = area.current!;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = area.current!;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  const gate = async () => {
    if (open) return;
    if (!env.signedIn) {
      area.current?.blur();
      return env.askSignIn(root.current!);
    }
    if (!env.channel) {
      area.current?.blur();
      if (!(await env.ensureChannel())) return;
      requestAnimationFrame(() => area.current?.focus());
    }
    setOpen(true);
  };

  const cancel = () => {
    setText(initial);
    setOpen(false);
    onCancel?.();
  };

  const send = async (sure = false) => {
    if (!text.trim() || pending) return;
    if (!sure && mayOffend(text)) return setReminder(true);
    setReminder(false);
    setPending(true);
    const ok = await onSubmit(text).catch(() => false);
    setPending(false);
    if (!ok) return;
    setText("");
    setOpen(false);
  };

  const big = size === 36 && env.signedIn;

  return (
    <div ref={root} className="flex items-start">
      {avatar &&
        (!env.signedIn ? (
          <Anonymous />
        ) : env.channel ? (
          <Avatar src={env.channel.avatar} name={env.channel.name} size={big ? 36 : 24} />
        ) : (
          <Avatar src={null} name={env.viewerName ?? "?"} size={big ? 36 : 24} />
        ))}
      <div className={`min-w-0 flex-1 ${avatar ? (big ? "ml-4 pt-2" : "ml-3") : ""}`}>
        <div className="relative">
          <textarea
            ref={area}
            rows={1}
            value={text}
            placeholder={placeholder}
            aria-label={placeholder ?? "Edit comment"}
            maxLength={10000}
            onFocus={gate}
            onChange={(e) => setText(e.target.value)}
            className="block w-full resize-none overflow-hidden border-b border-divider bg-transparent pb-1 text-sm leading-5 outline-none placeholder:text-muted"
          />
          <span className={`absolute inset-x-0 bottom-0 h-0.5 origin-center bg-text transition-transform duration-200 ${open ? "scale-x-100" : "scale-x-0"}`} />
        </div>
        {open && (
          <div className="mt-2 flex items-center justify-end gap-2">
            <div ref={pickerRef} className="relative mr-auto -ml-2">
              <button aria-label="Emoji" className={`grid size-10 place-items-center rounded-full hover:bg-chip-hover ${picker ? "text-blue" : ""}`} onClick={() => setPicker(!picker)}>
                <EmojiIcon className="size-6" />
              </button>
              {picker && <EmojiPicker className="absolute top-11 left-0 z-[2100] w-[328px] rounded-xl bg-menu p-2 shadow-[0_4px_32px_0_rgba(0,0,0,0.1)]" onPick={insert} />}
            </div>
            <button className="h-9 rounded-full px-4 text-sm font-medium hover:bg-chip-hover active:bg-press" onClick={cancel}>
              Cancel
            </button>
            <button
              disabled={!text.trim() || pending}
              className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-white disabled:bg-chip disabled:text-muted dark:text-[#0f0f0f] dark:disabled:text-muted"
              onClick={() => send()}
            >
              {submit}
            </button>
          </div>
        )}
      </div>
      {reminder && (
        <Modal label="Keep comments respectful" onClose={() => setReminder(false)} className="w-[400px] p-6">
          <h2 className="text-xl leading-7 font-bold">Keep comments respectful</h2>
          <p className="mt-3 text-sm leading-5 text-muted">
            If you&apos;re not sure whether your comment is respectful, review our{" "}
            <a href="https://www.youtube.com/howyoutubeworks/policies/community-guidelines/" target="_blank" rel="noreferrer" className="text-blue">
              Community Guidelines
            </a>
            .
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button className="h-9 rounded-full px-4 text-sm font-medium hover:bg-chip-hover" onClick={() => send(true)}>
              Post anyway
            </button>
            <button
              autoFocus
              className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-white dark:text-[#0f0f0f]"
              onClick={() => {
                setReminder(false);
                area.current?.focus();
              }}
            >
              Edit
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
