"use client";

import { useEffect, useState } from "react";
import type { Face } from "@/lib/editTypes";
import { Check } from "../DetailsForm";
import StudioDialog from "../StudioDialog";
import { primary } from "../styles";
import { useEditor } from "./context";

export default function FacePicker({ picked, onClose, onApply }: { picked: number[]; onClose: () => void; onApply: (faces: Face[], picked: number[]) => void }) {
  const { video } = useEditor();
  const [{ progress, faces }, setFound] = useState<{ progress: number; faces?: Face[] }>({ progress: 0 });
  const [on, setOn] = useState(picked);
  const done = Boolean(faces);
  const percent = Math.round(progress * 100);

  useEffect(() => {
    if (done) return;
    const load = () => fetch(`/api/studio/faces?id=${video.id}`).then((r) => r.json()).then(setFound, () => {});
    load();
    const timer = setInterval(load, 1000);
    return () => clearInterval(timer);
  }, [video.id, done]);

  return (
    <StudioDialog
      title="Select faces"
      width={480}
      onClose={onClose}
      actions={
        faces?.length ? (
          <button type="button" disabled={!on.length && !picked.length} onClick={() => onApply(faces, on)} className={primary}>
            Apply
          </button>
        ) : null
      }
    >
      {!faces && (
        <div role="status">
          <span className="block h-1 overflow-hidden rounded-full bg-chip">
            <span className="block h-full bg-text transition-[width]" style={{ width: `${percent}%` }} />
          </span>
          <p className="mt-4 mb-1 font-medium">Detecting faces ({percent}%)</p>
          <p className="text-muted">We&apos;re processing your video. Feel free to explore YouTube in the meantime. Processing will continue in the background.</p>
        </div>
      )}
      {faces?.length === 0 && <p>No faces were found in this video. You can add a custom blur instead.</p>}
      {faces && faces.length > 0 && (
        <>
          <Check label="Select all" checked={on.length === faces.length} onChange={(all) => setOn(all ? faces.map((_, i) => i) : [])} />
          <div className="-mx-1 mt-3 flex max-h-72 flex-wrap gap-2 overflow-y-auto p-1">
            {faces.map((face, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Face ${i + 1}`}
                aria-pressed={on.includes(i)}
                onClick={() => setOn(on.includes(i) ? on.filter((n) => n !== i) : [...on, i])}
                className={`size-[57px] rounded bg-cover ${on.includes(i) ? "outline-3 outline-text" : "hover:opacity-80"}`}
                style={{ backgroundImage: `url(${face.image})` }}
              />
            ))}
          </div>
        </>
      )}
    </StudioDialog>
  );
}
