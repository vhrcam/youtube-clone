"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useEscape } from "@/components/useEscape";
import { recordSearch } from "@/lib/actions/search";

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type Ctor = new () => Recognition;

export default function VoiceSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, setState] = useState<"listening" | "error" | "unsupported">("listening");
  const rec = useRef<Recognition | null>(null);
  const finalText = useRef("");

  const stop = () => {
    rec.current?.stop();
    setOpen(false);
  };
  useEscape(stop, open);

  useEffect(() => {
    if (!open) return;
    const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
    const Impl = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Impl) {
      queueMicrotask(() => setState("unsupported"));
      return;
    }
    const r = new Impl();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    finalText.current = "";
    r.onresult = (e) => {
      const said = Array.from(e.results, (res) => res[0].transcript).join("");
      setText(said);
      if (Array.from(e.results).every((res) => res.isFinal)) finalText.current = said;
    };
    r.onerror = () => setState("error");
    r.onend = () => {
      const q = finalText.current.trim();
      if (!q) return;
      setOpen(false);
      recordSearch(q);
      router.push(`/results?search_query=${encodeURIComponent(q).replace(/%20/g, "+")}`);
    };
    rec.current = r;
    r.start();
    return () => r.stop();
  }, [open, router]);

  return (
    <>
      <button
        aria-label="Search with your voice"
        title="Search with your voice"
        onClick={() => {
          setText("");
          setState("listening");
          setOpen(true);
        }}
        className="ml-4 flex size-10 shrink-0 items-center justify-center rounded-full bg-chip hover:bg-chip-hover"
      >
        <Icon name="mic" />
      </button>
      {open && (
        <div className="fixed inset-0 z-[2300] flex items-start justify-center bg-scrim pt-14" onClick={stop}>
          <div role="dialog" aria-label="Search with your voice" className="relative flex h-[520px] w-[min(780px,calc(100vw-32px))] flex-col rounded-xl bg-menu p-8" onClick={(e) => e.stopPropagation()}>
            <button aria-label="Close" onClick={stop} className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" />
            </button>
            <p className="text-2xl">
              {state === "unsupported" ? "Voice search isn't supported in this browser" : state === "error" ? "Didn't hear that. Try again." : text || "Listening..."}
            </p>
            <div className="mt-auto flex flex-col items-center pb-6">
              <button
                aria-label={state === "listening" ? "Stop listening" : "Try again"}
                onClick={() => {
                  if (state === "listening") rec.current?.stop();
                  else {
                    setState("listening");
                    setOpen(false);
                    setTimeout(() => setOpen(true), 0);
                  }
                }}
                className={`flex size-16 items-center justify-center rounded-full ${state === "listening" ? "animate-pulse bg-[#ff0033] text-white" : "bg-chip"}`}
              >
                <Icon name="mic" size={32} />
              </button>
              {state !== "listening" && <p className="mt-3 text-sm text-muted">Tap the microphone to try again</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
