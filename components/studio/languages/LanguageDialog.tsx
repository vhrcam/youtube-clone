"use client";

import { type ReactNode, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { saveTranslation } from "@/lib/actions/languages";
import type { VideoLanguage } from "@/lib/languages";
import type { LanguageVideo } from "@/lib/videoLanguages";
import { useCan } from "../Access";
import { Box } from "../DetailsForm";
import Hint from "../Hint";
import PreviewPlayer from "../PreviewPlayer";
import { primary, secondary } from "../styles";
import { useEscape } from "../useEscape";
import Options, { type Option } from "./Options";

const area = "mt-1 block w-full resize-none bg-transparent text-base leading-6 outline-none";

function Row({ icon, label, status, options, onAdd }: { icon: ReactNode; label: string; status: string | null; options: Option[]; onAdd: () => void }) {
  return (
    <div className="flex h-[54px] items-center gap-4 border-b border-studio-border px-4">
      {icon}
      <span className="flex-1 text-base font-medium">{label}</span>
      {status ? (
        <>
          <span className="w-[166px] text-sm text-muted">{status}</span>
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

export default function LanguageDialog({ video, language, subtitles, onAddSubtitles, onClose }: { video: LanguageVideo; language: VideoLanguage; subtitles: Option[]; onAddSubtitles: () => void; onClose: () => void }) {
  const canEdit = useCan("edit");
  const [title, setTitle] = useState(language.title ?? "");
  const [description, setDescription] = useState(language.description ?? "");
  const [saving, setSaving] = useState(false);
  const changed = title !== (language.title ?? "") || description !== (language.description ?? "");
  const missing = !title.trim() && Boolean(description.trim() || language.title);
  useEscape(onClose);

  const save = async () => {
    setSaving(true);
    const form = new FormData();
    form.set("title", title);
    form.set("description", description);
    const result = await saveTranslation(video.id, language.lang, form).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    toast("error" in result ? (result.error ?? "Couldn't save") : `${language.name} title and description published`);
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
            <Row icon={<Icon name="subtitles" />} label="Manual subtitles" status={language.subtitles === "draft" ? "Draft" : language.subtitles && "Published"} options={subtitles} onAdd={onAddSubtitles} />
          </div>
          <div className="shrink-0 md:w-[348px]">
            <div className="overflow-hidden rounded-xl">
              <PreviewPlayer src={`/stream/${video.id}/master.m3u8`} poster={video.thumbnail} duration={video.duration} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
