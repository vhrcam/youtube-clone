"use client";

import { useCallback, useEffect, useState } from "react";
import { type IconName, Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { loadElements } from "@/lib/actions/endscreens";
import { loadQuizzes } from "@/lib/actions/quizzes";
import { uploadCaptions } from "@/lib/actions/studio";
import { MIN_DURATION } from "@/lib/endscreenLayout";
import CardsEditor from "./CardsEditor";
import EndScreenEditor from "./EndScreenEditor";
import QuizEditor from "./quiz/QuizEditor";
import { secondary } from "./styles";

type Saved = Awaited<ReturnType<typeof loadElements>> & { quizzes: Awaited<ReturnType<typeof loadQuizzes>> };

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
  const hls = `/stream/${videoId}/master.m3u8`;
  const [saved, setSaved] = useState<Saved | null>(null);
  const [subtitles, setSubtitles] = useState<string | null>(null);
  const [open, setOpen] = useState<"end" | "cards" | "quizzes" | null>(null);
  const { ready, short, duration } = video;
  const load = useCallback(() => Promise.all([loadElements(videoId), loadQuizzes(videoId)]).then(([elements, quizzes]) => setSaved({ ...elements, quizzes }), () => {}), [videoId]);
  useEffect(() => {
    if (ready) load();
  }, [ready, load]);
  const close = () => {
    setOpen(null);
    load();
  };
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
              accept=".srt,.vtt"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                const form = new FormData();
                form.set("file", file);
                form.set("lang", language.code);
                form.set("label", language.name);
                const result = await uploadCaptions(videoId, form);
                if ("error" in result) toast(result.error ?? "Couldn't add subtitles");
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
            <Row icon="help" title="Add quizzes" text="Make your video more interactive with quizzes">
              {button("quizzes", saved?.quizzes.length)}
            </Row>
          </>
        )}
      </ul>
      {saved && open === "end" && <EndScreenEditor videoId={videoId} duration={duration} hls={hls} initial={saved.endScreen} onClose={close} />}
      {saved && open === "cards" && <CardsEditor videoId={videoId} duration={duration} hls={hls} initial={saved.cards} titles={saved.titles} onClose={close} />}
      {saved && open === "quizzes" && <QuizEditor videoId={videoId} duration={duration} hls={hls} saved={saved.quizzes} onClose={() => setOpen(null)} onSaved={close} />}
    </>
  );
}
