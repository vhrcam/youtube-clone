"use client";

import { useCallback, useEffect, useState } from "react";
import { type IconName, Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { loadEditor } from "@/lib/actions/editor";
import { saveCues } from "@/lib/actions/subtitles";
import { parseCues } from "@/lib/cues";
import type { EditorData } from "@/lib/editorData";
import { MIN_DURATION } from "@/lib/endscreenLayout";
import EditorDialog from "./editor/EditorDialog";
import { secondary } from "./styles";

function Row({ icon, title, text, children }: { icon: IconName; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-4 rounded-lg border border-studio-border px-4 py-4">
      <Icon name={icon} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <h4 className="text-base font-medium">{title}</h4>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {children}
    </li>
  );
}

export default function UploadElements({ videoId, language, video }: { videoId: string; language: { code: string; name: string }; video: { ready: boolean; short: boolean; duration: number } }) {
  const [saved, setSaved] = useState<EditorData | null>(null);
  const [subtitles, setSubtitles] = useState<string | null>(null);
  const [open, setOpen] = useState<"end" | "cards" | "quizzes" | null>(null);
  const { ready, short, duration } = video;
  const load = useCallback(() => loadEditor(videoId).then(setSaved, () => {}), [videoId]);
  useEffect(() => {
    if (ready) load();
  }, [ready, load]);
  const button = (kind: NonNullable<typeof open>, count: number | undefined, blocked?: string) => (
    <button type="button" disabled={!saved || Boolean(blocked)} title={blocked ?? (ready ? undefined : "Available after your video is processed")} onClick={() => setOpen(kind)} className={secondary}>
      {count ? "Edit" : "Add"}
    </button>
  );
  return (
    <>
      <ul className="mt-6 space-y-4">
        <Row icon="subtitles" title="Add subtitles" text={subtitles ?? "Reach a broader audience by adding subtitles to your video"}>
          <label className={`${secondary} cursor-pointer`}>
            {subtitles ? "Replace" : "Add"}
            <input
              type="file"
              accept=".srt,.vtt,.sbv"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                const cues = parseCues(await file.text());
                if (!cues.length) return toast("We couldn't read that caption file");
                const result = await saveCues(videoId, language.code, cues, false).catch(() => null);
                if (!result?.ok) toast(result?.error ?? "Couldn't add subtitles");
                else setSubtitles(`${language.name} (${file.name})`);
              }}
            />
          </label>
        </Row>
        {!short && (
          <>
            <Row icon="endScreen" title="Add an end screen" text="Promote related content at the end of your video">
              {button("end", saved?.endScreen.length, ready && duration < MIN_DURATION ? "Your video must be at least 25 seconds long" : undefined)}
            </Row>
            <Row icon="info" title="Add cards" text="Promote related content during your video">
              {button("cards", saved?.cards.length)}
            </Row>
            <Row icon="quiz" title="Add quizzes" text="Make your video more interactive with quizzes">
              {button("quizzes", saved?.quizzes.length)}
            </Row>
          </>
        )}
      </ul>
      {open && (
        <EditorDialog
          tool={open}
          videoId={videoId}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            load();
          }}
        />
      )}
    </>
  );
}
