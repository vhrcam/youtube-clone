"use client";

import { useCallback, useState, useTransition } from "react";
import { keep } from "@/components/player/store";
import { toast } from "@/components/Toast";
import Modal from "@/components/watch/Modal";
import { saveLanguages } from "@/lib/actions/watch";
import { LANGUAGES } from "@/lib/languages";
import { Checkbox } from "./SettingControl";

function Picker({ saved, onClose }: { saved: string[]; onClose: () => void }) {
  const [picked, setPicked] = useState(saved);
  const [saving, start] = useTransition();
  const same = picked.length === saved.length && picked.every((c) => saved.includes(c));

  const confirm = () =>
    start(async () => {
      await saveLanguages(picked);
      keep("player-audio", null);
      toast("Preference saved");
      onClose();
    });

  return (
    <Modal label="Preferred languages" onClose={onClose} scrim="bg-black/30 dark:bg-scrim" className="flex h-[560px] w-[320px] flex-col py-6">
      <h2 className="px-6 text-xl leading-7 font-bold">Preferred languages</h2>
      <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-6">
        {LANGUAGES.map(([code, name]) => (
          <label key={code} className="flex h-12 cursor-pointer items-center gap-5 pl-[7px]">
            <Checkbox checked={picked.includes(code)} onChange={(e) => setPicked(e.target.checked ? [...picked, code] : picked.filter((c) => c !== code))} />
            {name}
          </label>
        ))}
      </div>
      <div className="mx-6 mt-[17px] flex gap-2 border-t border-divider pt-3 text-sm font-medium">
        <button className="h-9 flex-1 rounded-full border border-divider hover:bg-hover" onClick={onClose}>
          Cancel
        </button>
        <button disabled={same || saving} className="h-9 flex-1 rounded-full bg-cta text-cta-text disabled:bg-chip disabled:text-[#909090]" onClick={confirm}>
          Confirm
        </button>
      </div>
    </Modal>
  );
}

export default function PreferredLanguages({ saved }: { saved: string[] }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button className="mt-[7px] block text-sm leading-5 font-medium text-blue" onClick={() => setOpen(true)}>
        Add or edit languages
      </button>
      <p className="text-sm leading-[18px] text-muted">Content with the original audio in one of your preferred languages will not be translated and will default to the original audio.</p>
      {open && <Picker saved={saved} onClose={close} />}
    </>
  );
}
