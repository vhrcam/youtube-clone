"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { deleteDub, publishDub, saveTranslation, setVideoLanguage } from "@/lib/actions/languages";
import { deleteSubtitles, publishSubtitles } from "@/lib/actions/subtitles";
import { LANGUAGES, newLanguage, type VideoLanguage } from "@/lib/languages";
import type { LanguageVideo } from "@/lib/videoLanguages";
import { useCan } from "../Access";
import Select from "../Select";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { useGate } from "../useGate";
import AddLanguage from "./AddLanguage";
import AddSubtitles from "./AddSubtitles";
import AudioDialog from "./AudioDialog";
import LanguageDialog from "./LanguageDialog";
import Options, { type Option } from "./Options";
import { audioStatus, subtitleStatus } from "./status";
import SubtitleEditor, { type SubtitleFile } from "./SubtitleEditor";

type Task = { kind: "add" | "edit" | "audio" | "video language"; lang: string; file?: SubtitleFile | null } | { kind: "delete"; title: string; text: string; run: () => Promise<{ error?: string }> };

const iconButton = "flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover";
const head = "font-medium";

async function report(work: Promise<{ error?: string }>, done: string) {
  const { error } = await work.catch(() => ({ error: "Something went wrong" }));
  toast(error ?? done);
}

function Cell({ label, status, onAdd, onEdit, options = [] }: { label: string; status: string | null; onAdd?: () => void; onEdit?: () => void; options?: Option[] }) {
  if (!status) {
    return (
      <td className="group/cell relative">
        <span className={onAdd ? "group-focus-within/cell:opacity-0 group-hover/cell:opacity-0" : ""}>–</span>
        {onAdd && (
          <button type="button" onClick={onAdd} title="Add" aria-label={`Add ${label}`} className={`${iconButton} absolute top-1/2 -left-2 -translate-y-1/2 opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100`}>
            <Icon name="edit" />
          </button>
        )}
      </td>
    );
  }
  return (
    <td className="group/cell">
      <div className="flex items-center gap-1">
        {status}
        <span className="flex opacity-0 group-hover/cell:opacity-100 focus-within:opacity-100 has-[:popover-open]:opacity-100">
          {onEdit && (
            <button type="button" onClick={onEdit} title="Edit" aria-label={`Edit ${label}`} className={iconButton}>
              <Icon name="edit" />
            </button>
          )}
          {options.length > 0 && <Options name={`${label} options`} options={options} />}
        </span>
      </div>
    </td>
  );
}

function PickVideoLanguage({ video, onClose }: { video: LanguageVideo; onClose: () => void }) {
  const [lang, setLang] = useState(video.language ?? "");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const result = await setVideoLanguage(video.id, lang).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    if ("error" in result) return toast(result.error ?? "Couldn't save");
    onClose();
  };
  return (
    <StudioDialog
      title="Video language"
      width={480}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!lang || lang === video.language || saving} onClick={save} className={primary}>
            Confirm
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm text-muted">Select the original language of your video, its title and description.</p>
      <Select label="Video language" value={lang} options={LANGUAGES} onChange={setLang} />
    </StudioDialog>
  );
}

export default function VideoLanguages({ video }: { video: LanguageVideo }) {
  const canEdit = useCan("edit");
  const canDub = canEdit && video.ready;
  const canTranslate = useGate("languages");
  const canCaption = useCan("subtitles") && video.ready;
  const [added, setAdded] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [task, setTask] = useState<Task | null>(video.language || !canEdit ? null : { kind: "video language", lang: "" });
  const { own, translations } = video;
  const rows = [...translations, ...added.filter((lang) => lang !== own?.lang && !translations.some((t) => t.lang === lang)).map(newLanguage)].sort((a, b) => a.name.localeCompare(b.name));
  const opened = rows.find((l) => l.lang === open);
  const close = () => setTask(null);
  const addAudio = (lang: string) => canTranslate() && setTask({ kind: "audio", lang });

  const audioOptions = ({ lang, name, audio }: VideoLanguage): Option[] => [
    audio === "published"
      ? ["Unpublish", "unlisted", () => report(publishDub(video.id, lang, false), `${name} audio unpublished`)]
      : ["Publish", "public", () => report(publishDub(video.id, lang, true), `${name} audio published`)],
    ["Delete", "trash", () => setTask({ kind: "delete", title: `Delete ${name} audio?`, text: "Once deleted, the audio won't be available and you can't republish it.", run: () => deleteDub(video.id, lang) })],
  ];
  const subtitleOptions = ({ lang, name, subtitles, draft }: VideoLanguage): Option[] => [
    ["Edit", "edit", () => setTask({ kind: "edit", lang })],
    ...(draft ? [["Publish", "public", () => report(publishSubtitles(video.id, lang, true), `${name} subtitles published`)] satisfies Option] : []),
    ...(subtitles === "published"
      ? ([
          ["Unpublish", "unlisted", () => report(publishSubtitles(video.id, lang, false), `${name} subtitles unpublished`)],
          ["Download", "download", () => Object.assign(document.createElement("a"), { href: `/stream/${video.id}/captions/${lang}.vtt`, download: `${video.title} (${name}).vtt` }).click()],
        ] satisfies Option[])
      : []),
    ["Delete", "trash", () => setTask({ kind: "delete", title: `Delete ${name} subtitles?`, text: "The subtitles are removed from your video. This can't be undone.", run: () => deleteSubtitles(video.id, lang) })],
  ];
  const deleteText = ({ lang, name }: VideoLanguage) => {
    const form = new FormData();
    form.set("thumb", "");
    setTask({ kind: "delete", title: `Delete the ${name} title and description?`, text: `Viewers who speak ${name} will see the original title, description and thumbnail.`, run: () => saveTranslation(video.id, lang, form) });
  };

  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Languages</h1>
      <p className="mt-5 flex h-6 items-center text-base font-medium">
        Video language: {own?.name ?? "Not set"}
        {canEdit && (
          <button type="button" onClick={() => setTask({ kind: "video language", lang: "" })} aria-label="Change the video language" title="Edit" className="ml-0.5 flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="edit" />
          </button>
        )}
      </p>
      {own && <p className="mt-1.5 text-sm">{own.name} subtitles are the default source for auto-translation of subtitles and audio.</p>}
      {own && canCaption && (
        <div className="mt-7 flex gap-2.5">
          <button type="button" onClick={() => setTask({ kind: "edit", lang: own.lang })} className={secondary}>
            Edit subtitles
          </button>
          <button type="button" onClick={() => setTask({ kind: "add", lang: own.lang })} className={secondary}>
            Upload manual
          </button>
        </div>
      )}
      <h2 className="mt-[34px] text-base font-medium">Translations</h2>
      {!video.ready && <p className="mt-3 text-sm text-muted">You can add subtitles and audio after your video is processed.</p>}
      {rows.length > 0 && (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed border-collapse text-left text-sm">
            <thead>
              <tr className="h-12 border-y border-studio-border text-xs text-muted">
                <th className={`${head} w-[40%] pl-3`}>Language</th>
                <th className={`${head} w-[24%]`}>Audio</th>
                <th className={`${head} w-[24%]`}>Subtitles</th>
                <th className={head}>Title &amp; description</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.lang} className="h-[65px] border-b border-studio-border hover:bg-chip/50">
                  <td className="pl-[18px]">
                    <button type="button" onClick={() => setOpen(l.lang)} className="hover:underline">
                      {l.name}
                    </button>
                  </td>
                  <Cell label={`${l.name} audio`} status={audioStatus(l)} onAdd={canDub ? () => addAudio(l.lang) : undefined} options={canDub ? audioOptions(l) : []} />
                  <Cell
                    label={`${l.name} subtitles`}
                    status={subtitleStatus(l)}
                    onAdd={canCaption ? () => setTask({ kind: "add", lang: l.lang }) : undefined}
                    onEdit={canCaption ? () => setTask({ kind: "edit", lang: l.lang }) : undefined}
                    options={canCaption ? subtitleOptions(l).slice(1) : []}
                  />
                  <Cell
                    label={`${l.name} title and description`}
                    status={(l.title || l.thumbnail) && "Published"}
                    onAdd={canEdit ? () => setOpen(l.lang) : undefined}
                    onEdit={canEdit ? () => setOpen(l.lang) : undefined}
                    options={canEdit ? [["Delete", "trash", () => deleteText(l)]] : []}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(canEdit || canCaption) && (
        <div className="mt-6">
          <AddLanguage
            taken={[...rows.map((l) => l.lang), own?.lang ?? ""]}
            onAdd={(lang) => {
              if (!own) return setTask({ kind: "video language", lang: "" });
              setAdded([...added, lang]);
              setOpen(lang);
            }}
          />
        </div>
      )}
      {opened && (
        <LanguageDialog
          key={opened.lang}
          video={video}
          language={opened}
          audio={{ options: audioOptions(opened), onAdd: () => addAudio(opened.lang) }}
          subtitles={{ options: subtitleOptions(opened), onAdd: () => setTask({ kind: "add", lang: opened.lang }) }}
          onClose={() => setOpen(null)}
        />
      )}
      {task?.kind === "video language" && <PickVideoLanguage video={video} onClose={close} />}
      {task?.kind === "add" && <AddSubtitles video={video} lang={task.lang} onOpen={(file) => setTask({ kind: "edit", lang: task.lang, file })} onClose={close} />}
      {task?.kind === "audio" && <AudioDialog videoId={video.id} lang={task.lang} name={newLanguage(task.lang).name} onClose={close} />}
      {task?.kind === "edit" && <SubtitleEditor videoId={video.id} lang={task.lang} file={task.file} onClose={close} />}
      {task?.kind === "delete" && (
        <StudioDialog
          title={task.title}
          width={440}
          onClose={close}
          actions={
            <>
              <button type="button" onClick={close} className={secondary}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  report(task.run(), "Deleted");
                }}
                className={primary}
              >
                Delete
              </button>
            </>
          }
        >
          <p className="text-sm">{task.text}</p>
        </StudioDialog>
      )}
    </div>
  );
}
