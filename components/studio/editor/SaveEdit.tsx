"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { saveVideoEdit } from "@/lib/actions/editor";
import type { Change, EditState } from "@/lib/editTypes";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";
import { Actions, useEditor } from "./context";

export default function SaveEdit({ ready, action = "Save", change, onClose, onSaved }: { ready: boolean; action?: string; change: () => Change; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const { video } = useEditor();
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const result = await saveVideoEdit(video.id, change()).catch(() => ({ error: "Something went wrong" }));
    setSaving(false);
    setAsking(false);
    if (!("state" in result)) return toast(result.error ?? "Couldn't save");
    onSaved(result.state);
  };
  return (
    <>
      <Actions ready={ready} saving={saving} onBack={onClose} onSave={() => setAsking(true)} />
      {asking && (
        <StudioDialog
          title="Save changes?"
          width={440}
          onClose={() => setAsking(false)}
          actions={
            <>
              <button type="button" onClick={() => setAsking(false)} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={save} className={primary}>
                {action}
              </button>
            </>
          }
        >
          <p>Your video will be processed again, which can take a while. Viewers see the current version until it&apos;s done. You can&apos;t go back to the original after you save.</p>
        </StudioDialog>
      )}
    </>
  );
}
