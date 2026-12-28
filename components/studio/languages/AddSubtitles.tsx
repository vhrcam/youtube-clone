"use client";

import { useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { toast } from "@/components/Toast";
import { parseCues } from "@/lib/cues";
import { Radio } from "../DetailsForm";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import type { SubtitleFile } from "./SubtitleEditor";

function Way({ icon, title, text, onClick }: { icon: IconName; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 rounded-lg p-3 text-left hover:bg-hover">
      <Icon name={icon} className="shrink-0" />
      <span>
        <span className="block text-base font-medium">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
    </button>
  );
}

export default function AddSubtitles({ name, upload = false, onOpen, onClose }: { name: string; upload?: boolean; onOpen: (file: SubtitleFile | null) => void; onClose: () => void }) {
  const [picking, setPicking] = useState(upload);
  const [timed, setTimed] = useState(true);
  const chooser = useRef<HTMLInputElement>(null);
  if (!picking) {
    return (
      <StudioDialog title={`${name} subtitles`} width={480} onClose={onClose}>
        <div className="-mx-3">
          <Way icon="cloudUpload" title="Upload file" text="Use a subtitle file from your computer" onClick={() => setPicking(true)} />
          <Way icon="keyboard" title="Type manually" text="Enter your subtitles as you watch the video" onClick={() => onOpen(null)} />
        </div>
      </StudioDialog>
    );
  }
  const read = async (file: File) => {
    const text = await file.text();
    if (timed ? parseCues(text).length : text.trim()) onOpen({ text, timed });
    else toast(timed ? "We couldn't find any subtitles with times in that file" : "That file is empty");
  };
  return (
    <StudioDialog
      title="Select subtitle file type"
      width={480}
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" onClick={() => chooser.current!.click()} className={primary}>
            Continue
          </button>
        </>
      }
    >
      <Radio checked={timed} onChange={() => setTimed(true)} label="With timing" help="The file has the text and when to show each line (.srt, .vtt, .sbv)" />
      <Radio checked={!timed} onChange={() => setTimed(false)} label="Without timing" help="The file only has the text. It's matched to the speech in your video (.txt)" />
      <input
        ref={chooser}
        type="file"
        accept={timed ? ".srt,.vtt,.sbv" : ".txt"}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) read(file);
        }}
      />
    </StudioDialog>
  );
}
