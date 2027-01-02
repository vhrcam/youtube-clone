"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { saveTranslation } from "@/lib/actions/languages";
import type { VideoLanguage } from "@/lib/languages";
import type { LanguageVideo } from "@/lib/videoLanguages";
import { useCan } from "../Access";
import { Box } from "../DetailsForm";
import { SpeakerIcon } from "../editor/icons";
import Hint from "../Hint";
import PreviewPlayer from "../PreviewPlayer";
import Select from "../Select";
import { primary, secondary } from "../styles";
import { useGate } from "../useGate";
import Options, { type Option } from "./Options";
import { audioStatus, subtitleStatus } from "./status";

const area = "mt-1 block w-full resize-none bg-transparent text-base leading-6 outline-none";

function Row({ icon, label, note, status, options, onAdd }: { icon: ReactNode; label: string; note?: ReactNode; status: string | null; options: Option[]; onAdd: () => void }) {
  return (
    <div className="flex h-[54px] items-center gap-4 border-b border-studio-border px-4">
      {icon}
      <span className="flex-1 text-base font-medium">{label}</span>
      {status ? (
        <>
          {note && <div className="w-[93px] text-sm text-muted">{note}</div>}
          <span className="w-[135px] text-sm text-muted">{status}</span>
          <Options name={`${label} options`} options={options} />
        </>
      ) : (
        <button type="button" aria-label={`Add ${label.toLowerCase()}`} onClick={onAdd} className={secondary}>
          Add
        </button>
      )}
    </div>
  );
}

type Part = { options: Option[]; onAdd: () => void };

export default function LanguageDialog({ video, language, audio, subtitles, onClose }: { video: LanguageVideo; language: VideoLanguage; audio: Part; subtitles: Part; onClose: () => void }) {
  const canEdit = useCan("edit");
  const canCaption = useCan("subtitles");
  const canTranslate = useGate("languages");
  const [picked, setPicked] = useState<string | null>(null);
  const [title, setTitle] = useState(language.title ?? "");
  const [description, setDescription] = useState(language.description ?? "");
  const [image, setImage] = useState<{ file: File; url: string } | "removed" | null>(null);
  const chooser = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const changed = title !== (language.title ?? "") || description !== (language.description ?? "") || image !== null;
  const missing = !title.trim() && Boolean(description.trim() || language.title);
  const dubs = video.translations.filter((l) => l.audio);
  const heard = dubs.find((l) => l.lang === picked) ?? (language.audio && picked !== video.language ? language : null);
  const url = image && image !== "removed" ? image.url : null;
  const thumbnail = url ?? (image ? null : language.thumbnail);
  useEscape(onClose);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const choose = () => canTranslate() && chooser.current!.click();
  const save = async () => {
    setSaving(true);
    const form = new FormData();
    form.set("title", title);
    form.set("description", description);
    if (image) form.set("thumb", image === "removed" ? "" : image.file);
    const result = await saveTranslation(video.id, language.lang, form).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    if ("error" in result) return toast(result.error ?? "Couldn't save");
    setImage(null);
    toast(`${language.name} translation published`);
  };

  return (
    <div className="fixed inset-0 z-[2150] flex items-center justify-center bg-scrim p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={language.name} className="flex max-h-full w-[984px] max-w-full flex-col rounded-2xl bg-studio-card">
        <div className="flex h-16 shrink-0 items-center pr-4 pl-6">
          <Icon name="language" />
          <h2 className="mr-4 ml-3 min-w-0 flex-1 truncate text-xl font-medium">{language.name}</h2>
          {canEdit && (
            <button type="button" disabled={!changed || missing || saving} onClick={save} className={primary}>
              {language.title ? "Update" : "Publish"}
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close" className="ml-1 flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="flex min-h-0 gap-10 overflow-y-auto pt-3 pr-3 pb-5 pl-6 max-md:flex-col max-md:gap-6 max-md:pr-6">
          <div className="min-w-0 flex-1">
            {canEdit && (
              <>
                <h3 className="mt-1.5 mb-3.5 text-base font-medium">Title and description</h3>
                <Box
                  label="Title"
                  hint={
                    <Hint about="translated titles" article="titles">
                      Viewers who speak {language.name} see this title, and can find your video with it in search.
                    </Hint>
                  }
                  count={title.length}
                  max={100}
                  error={missing ? "Add a title" : null}
                >
                  <textarea aria-label="Title" rows={2} value={title} onChange={(e) => setTitle(e.target.value.replace(/\n/g, "").slice(0, 100))} placeholder={video.title} className={area} />
                </Box>
                <div className="h-3.5" />
                <Box
                  label="Description"
                  hint={
                    <Hint about="translated descriptions" article="titles">
                      If you leave this empty, viewers see the original description.
                    </Hint>
                  }
                  count={description.length}
                  max={5000}
                >
                  <textarea aria-label="Description" value={description} onChange={(e) => setDescription(e.target.value.slice(0, 5000))} placeholder={video.own?.description ?? ""} className={`${area} h-[118px]`} />
                </Box>
                <div className="h-9" />
              </>
            )}
            {canEdit && !video.isShort && (
              <Row
                icon={<Icon name="image" />}
                label="Thumbnail"
                // eslint-disable-next-line @next/next/no-img-element
                note={thumbnail && <img src={thumbnail} alt="" className="h-9 w-16 rounded object-cover" />}
                status={thumbnail && (url ? "Not saved yet" : "Published")}
                options={[
                  ["Change", "edit", choose],
                  ["Delete", "trash", () => setImage(language.thumbnail ? "removed" : null)],
                ]}
                onAdd={choose}
              />
            )}
            <input
              ref={chooser}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              aria-label="Thumbnail file"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setImage({ file, url: URL.createObjectURL(file) });
                e.target.value = "";
              }}
            />
            {canEdit && <Row icon={<SpeakerIcon />} label={language.audio ? "Audio" : "Dub"} note={language.autoDub ? "Auto-dubbed" : undefined} status={audioStatus(language)} {...audio} />}
            {canCaption && <Row icon={<Icon name="subtitles" />} label="Manual subtitles" status={subtitleStatus(language)} {...subtitles} />}
          </div>
          <div className="shrink-0 md:w-[348px]">
            <div className="overflow-hidden rounded-xl">
              <PreviewPlayer src={heard ? `/api/studio/dub?v=${video.id}&lang=${heard.lang}` : `/stream/${video.id}/master.m3u8`} poster={thumbnail ?? video.thumbnail} duration={video.duration} />
            </div>
            {video.own && dubs.length > 0 && <Select label="Preview" value={heard?.lang ?? video.own.lang} options={[video.own, ...dubs].map((l) => [l.lang, l.name] as const)} onChange={setPicked} className="mt-3.5" />}
          </div>
        </div>
      </div>
    </div>
  );
}
