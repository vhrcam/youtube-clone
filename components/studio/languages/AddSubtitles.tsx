"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import { loadCues, saveCues } from "@/lib/actions/subtitles";
import { parseCues, timeText, writeCues } from "@/lib/cues";
import { languageName } from "@/lib/languages";
import { canTranslate, translateCues } from "@/lib/subtitleTranslation";
import type { LanguageVideo } from "@/lib/videoLanguages";
import { Radio } from "../DetailsForm";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";
import type { SubtitleFile } from "./SubtitleEditor";

function Way({ icon, title, text, disabled, onClick }: { icon: IconName; title: string; text: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="flex w-full items-center gap-4 rounded-lg p-3 text-left hover:bg-hover disabled:opacity-60 disabled:hover:bg-transparent">
      <Icon name={icon} className="shrink-0" />
      <span>
        <span className="block text-base font-medium">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
    </button>
  );
}

function FileButton({ accept, onText, className, children }: { accept: string; onText: (text: string) => void; className: string; children: React.ReactNode }) {
  const chooser = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => chooser.current!.click()} className={className}>
        {children}
      </button>
      <input
        ref={chooser}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onText(await file.text());
        }}
      />
    </>
  );
}

export default function AddSubtitles({ video, lang, onOpen, onClose }: { video: LanguageVideo; lang: string; onOpen: (file: SubtitleFile | null) => void; onClose: () => void }) {
  const [step, setStep] = useState<"ways" | "file" | "sync">("ways");
  const [timed, setTimed] = useState(true);
  const [text, setText] = useState("");
  const [can, setCan] = useState<boolean | null>(null);
  const [working, setWorking] = useState<number | null>(null);
  const stop = useRef<AbortController>(null);
  const { own } = video;
  const mine = own?.lang === lang;
  const cancel = (
    <button type="button" onClick={onClose} className={secondary}>
      Cancel
    </button>
  );

  useEffect(() => {
    if (own && !mine) canTranslate(own.lang, lang).then(setCan);
  }, [own, mine, lang]);
  useEffect(() => () => stop.current?.abort(), []);

  const sync = async () => {
    setWorking(0);
    const track = await loadCues(video.id, lang).catch(() => null);
    const result = track && (await saveCues(video.id, lang, timeText(text, track.source, track.video.duration), false).catch(() => null));
    setWorking(null);
    if (!result || "error" in result) return toast(result?.error ?? "Something went wrong");
    toast(`${languageName(lang)} subtitles published`);
    onClose();
  };
  const translate = async () => {
    const { signal } = (stop.current = new AbortController());
    setWorking(0);
    try {
      const track = await loadCues(video.id, lang);
      const cues = await translateCues(track!.source, own!.lang, lang, { signal, onPart: (_, done) => setWorking(done) });
      if (!signal.aborted) onOpen({ text: writeCues(cues), timed: true });
    } catch {
      setWorking(null);
      toast("Couldn't translate the subtitles");
    }
  };

  if (step === "file") {
    return (
      <StudioDialog
        title="Select subtitle file type"
        width={480}
        onClose={onClose}
        actions={
          <>
            {cancel}
            <FileButton
              accept={timed ? ".srt,.vtt,.sbv" : ".txt"}
              onText={(text) => {
                if (timed ? parseCues(text).length : text.trim()) onOpen({ text, timed });
                else toast(timed ? "We couldn't find any subtitles with times in that file" : "That file is empty");
              }}
              className={primary}
            >
              Continue
            </FileButton>
          </>
        }
      >
        <Radio checked={timed} onChange={() => setTimed(true)} label="With timing" help="The file has the text and when to show each line (.srt, .vtt, .sbv)" />
        <Radio checked={!timed} onChange={() => setTimed(false)} label="Without timing" help="The file only has the text. It's matched to the speech in your video (.txt)" />
      </StudioDialog>
    );
  }
  if (step === "sync") {
    return (
      <StudioDialog
        title="Auto-sync"
        width={640}
        onClose={onClose}
        actions={
          <>
            {cancel}
            <button type="button" disabled={!text.trim() || working !== null} onClick={() => onOpen({ text, timed: false })} className={secondary}>
              Edit
            </button>
            <button type="button" disabled={!text.trim() || working !== null} onClick={sync} className={primary}>
              Save and close
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">Enter the words in the video or upload a transcript file. Timings are set automatically.</p>
        <textarea
          autoFocus
          aria-label="Transcript"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or paste your transcript"
          className={`${input} mt-4 block h-[min(320px,40vh)] w-full resize-none p-3 text-sm`}
        />
        <FileButton accept=".txt" onText={setText} className={`${secondary} mt-3`}>
          <Icon name="cloudUpload" />
          Upload file
        </FileButton>
      </StudioDialog>
    );
  }
  return (
    <StudioDialog title={`${languageName(lang)} subtitles`} width={480} onClose={onClose}>
      {working === null ? (
        <div className="-mx-3">
          <Way icon="cloudUpload" title="Upload file" text="Use a subtitle file from your computer" onClick={() => setStep("file")} />
          {mine && <Way icon="customize" title="Auto-sync" text="Type or paste a transcript and the timings are set for you" onClick={() => setStep("sync")} />}
          <Way icon="keyboard" title="Type manually" text="Enter your subtitles as you watch the video" onClick={() => onOpen(null)} />
          {own && !mine && (
            <Way
              icon="language"
              title="Auto-translate"
              text={own.subtitles !== "published" ? `Publish ${own.name} subtitles first` : can === false ? "Not available for this language in your browser" : `Translate your ${own.name} subtitles automatically`}
              disabled={own.subtitles !== "published" || !can}
              onClick={translate}
            />
          )}
        </div>
      ) : (
        <p role="status" className="py-6 text-center text-sm">
          Translating your subtitles… {Math.round(working * 100)}%
        </p>
      )}
    </StudioDialog>
  );
}
