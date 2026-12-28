"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { LANGUAGES, languageName } from "@/lib/languages";
import type { ChannelText } from "@/lib/translations";
import { Box } from "../DetailsForm";
import Select from "../Select";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";

type Channel = { name: string; description: string; language: string; translations: ChannelText[] };

const field = "mt-1 block w-full bg-transparent text-base outline-none";
const iconButton = "flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-hover";

function TranslationDialog({ channel, first, onDone, onClose }: { channel: Channel; first?: ChannelText; onDone: (language: string, text: ChannelText) => void; onClose: () => void }) {
  const [language, setLanguage] = useState(channel.language);
  const [text, setText] = useState(first ?? { lang: "", name: "", description: "" });
  const taken = channel.translations.map((t) => t.lang).filter((lang) => lang !== first?.lang);
  const free = (skip: string) => LANGUAGES.filter(([code]) => code !== skip && !taken.includes(code));
  const set = (patch: Partial<ChannelText>) => setText({ ...text, ...patch });
  return (
    <StudioDialog
      title="Translate channel name and description"
      width={880}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!language || !text.lang || !text.name.trim()} onClick={() => onDone(language, { ...text, name: text.name.trim() })} className={primary}>
            Done
          </button>
        </>
      }
    >
      <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
        <Select label="Original language" value={language} options={free(text.lang)} onChange={setLanguage} />
        <Select label="Translation language" value={text.lang} options={free(language)} onChange={(lang) => set({ lang })} className="max-md:order-1" />
        <div className={`${input} px-3 py-2`}>
          <p className="text-xs text-muted">Channel name</p>
          <p className="mt-1 text-base">{channel.name}</p>
        </div>
        <div className="max-md:order-1">
          <Box label="Channel name (required)" count={text.name.length} max={50}>
            <input aria-label="Translated channel name" value={text.name} maxLength={50} onChange={(e) => set({ name: e.target.value })} className={field} />
          </Box>
        </div>
        <div className={`${input} max-h-[230px] overflow-y-auto px-3 py-2`}>
          <p className="text-xs text-muted">Description</p>
          <p className="mt-1 text-base break-words whitespace-pre-line">{channel.description || "–"}</p>
        </div>
        <div className="max-md:order-1">
          <Box label="Description" count={text.description.length} max={1000}>
            <textarea aria-label="Translated description" rows={7} value={text.description} maxLength={1000} onChange={(e) => set({ description: e.target.value })} className={`${field} resize-none`} />
          </Box>
        </div>
      </div>
    </StudioDialog>
  );
}

export default function ChannelTranslations({ onChange, ...channel }: Channel & { onChange: (patch: Pick<Channel, "language" | "translations">) => void }) {
  const { language, translations } = channel;
  const [open, setOpen] = useState<{ first?: ChannelText } | null>(null);
  return (
    <div className="mt-3">
      {translations.map((t) => (
        <div key={t.lang} className="flex h-12 items-center gap-1 border-b border-studio-border text-sm">
          <span className="w-44 shrink-0 truncate pr-3">{languageName(t.lang)}</span>
          <span className="min-w-0 flex-1 truncate text-muted">{t.name}</span>
          <button type="button" title="Edit" aria-label={`Edit ${languageName(t.lang)}`} onClick={() => setOpen({ first: t })} className={iconButton}>
            <Icon name="edit" />
          </button>
          <button type="button" title="Delete" aria-label={`Delete ${languageName(t.lang)}`} onClick={() => onChange({ language, translations: translations.filter((x) => x !== t) })} className={iconButton}>
            <Icon name="trash" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setOpen({})} className={`${secondary} ${translations.length ? "mt-3" : ""}`}>
        <Icon name="add" />
        Add language
      </button>
      {open && (
        <TranslationDialog
          channel={channel}
          first={open.first}
          onClose={() => setOpen(null)}
          onDone={(original, text) => {
            onChange({ language: original, translations: [...translations.filter((t) => t !== open.first), text].sort((a, b) => languageName(a.lang).localeCompare(languageName(b.lang))) });
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
