"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { savePlaylistText, setPlaylistLanguage } from "@/lib/actions/studioPlaylists";
import { LANGUAGES, languageName } from "@/lib/languages";
import type { StudioPlaylist } from "@/lib/studioPlaylists";
import type { PlaylistText } from "@/lib/translations";
import { useCan } from "../Access";
import AddLanguage from "../languages/AddLanguage";
import Options from "../languages/Options";
import Select from "../Select";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";
import { invalid, TextFields } from "./fields";

const head = "font-medium";

async function report(result: Promise<{ error: string } | { id: string }>, done: string) {
  const r = await result.catch(() => ({ error: "Something went wrong" }));
  toast("error" in r ? r.error : done);
  return !("error" in r);
}

function TranslationDialog({ playlist, lang, text, onClose }: { playlist: StudioPlaylist; lang: string; text?: PlaylistText; onClose: () => void }) {
  const [value, setValue] = useState({ title: text?.title ?? "", description: text?.description ?? "" });
  const [saving, setSaving] = useState(false);
  const same = value.title === text?.title && value.description === text.description;
  const save = async () => {
    setSaving(true);
    const saved = await report(savePlaylistText(playlist.id, lang, value), `${languageName(lang)} translation published`);
    setSaving(false);
    if (saved) onClose();
  };
  return (
    <StudioDialog
      title={languageName(lang)}
      width={880}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={same || saving || invalid(value)} onClick={save} className={primary}>
            Update
          </button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <p className="text-sm font-medium">{`Original language: ${languageName(playlist.language!)}`}</p>
          {[
            ["Title", playlist.title],
            ["Description", playlist.description || "–"],
          ].map(([label, original]) => (
            <div key={label} className={`${input} max-h-[260px] overflow-y-auto px-3 py-2`}>
              <p className="text-xs text-muted">{label}</p>
              <p className="mt-1 text-base break-words whitespace-pre-line">{original}</p>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <p className="text-sm font-medium">{`Translation: ${languageName(lang)}`}</p>
          <TextFields value={value} rows={7} onChange={setValue} />
        </div>
      </div>
    </StudioDialog>
  );
}

export default function PlaylistLanguages({ playlist, texts }: { playlist: StudioPlaylist; texts: PlaylistText[] }) {
  const canEdit = useCan("edit");
  const [open, setOpen] = useState<string | null>(null);
  const { id, language } = playlist;
  const rows = texts.toSorted((a, b) => languageName(a.lang).localeCompare(languageName(b.lang)));
  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto text-[32px] leading-10 font-bold">Languages</h1>
        {canEdit && language && <AddLanguage taken={[language, ...texts.map((t) => t.lang)]} onAdd={setOpen} />}
      </div>
      <Select
        label="Set language"
        value={language ?? ""}
        options={LANGUAGES}
        disabled={!canEdit}
        onChange={(lang) => void report(setPlaylistLanguage(id, lang), "Changes saved")}
        className="mt-6 max-w-[352px]"
      />
      <p className="mt-2 max-w-[640px] text-sm text-muted">The language of the original title and description. Viewers who use YouTube in another language see your translation instead.</p>
      <h2 className="mt-8 text-base font-medium">Translations</h2>
      {rows.length ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] table-fixed border-collapse text-left text-sm">
            <thead>
              <tr className="h-12 border-y border-studio-border text-xs text-muted">
                <th className={`${head} w-[30%] pl-3`}>Language</th>
                <th className={head}>Title &amp; description</th>
                <th className="w-28" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ lang, title, description }) => (
                <tr key={lang} className="h-[65px] border-b border-studio-border hover:bg-chip/50">
                  <td className="pl-[18px]">{languageName(lang)}</td>
                  <td className="pr-4">
                    <p className="truncate">{title}</p>
                    <p className="truncate text-xs text-muted">{description}</p>
                  </td>
                  <td>
                    {canEdit && (
                      <div className="flex justify-end pr-2">
                        <button type="button" onClick={() => setOpen(lang)} title="Edit" aria-label={`Edit ${languageName(lang)}`} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                          <Icon name="edit" />
                        </button>
                        <Options name={`${languageName(lang)} options`} options={[["Delete", "trash", () => void report(savePlaylistText(id, lang, null), `${languageName(lang)} translation deleted`)]]} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">{language ? "Add a language to translate the title and description." : "Set the original language first."}</p>
      )}
      {open && <TranslationDialog playlist={playlist} lang={open} text={texts.find((t) => t.lang === open)} onClose={() => setOpen(null)} />}
    </div>
  );
}
