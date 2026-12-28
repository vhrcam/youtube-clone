"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "@/components/Toast";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";

export default function AudioDialog({ videoId, lang, name, onClose }: { videoId: string; lang: string; name: string; onClose: () => void }) {
  const router = useRouter();
  const chooser = useRef<HTMLInputElement>(null);
  const request = useRef<XMLHttpRequest>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sent, setSent] = useState<number | null>(null);

  const close = () => {
    if (sent === 100) return;
    request.current?.abort();
    onClose();
  };
  const publish = () => {
    const xhr = (request.current = new XMLHttpRequest());
    xhr.open("PUT", `/api/studio/dub?${new URLSearchParams({ v: videoId, lang })}`);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => setSent(Math.floor((e.loaded / e.total) * 100));
    xhr.onload = xhr.onerror = () => {
      setSent(null);
      if (xhr.status !== 200) return toast(xhr.response?.error ?? "Upload failed. Try again.");
      toast(`${name} audio published`);
      router.refresh();
      onClose();
    };
    xhr.send(file);
    setSent(0);
  };

  return (
    <StudioDialog
      title={`${name} audio`}
      width={528}
      onClose={close}
      actions={
        <>
          <button type="button" disabled={sent === 100} onClick={close} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={!file || sent !== null} onClick={publish} className={primary}>
            Publish
          </button>
        </>
      }
    >
      <div className="mx-auto max-w-[400px] py-5 text-center text-sm">
        <h3 className="truncate text-base font-medium">{file?.name ?? "Add audio track"}</h3>
        {sent === null ? (
          <p>You will not be able to trim or adjust the timing of secondary audio tracks in the editor, so your track should roughly align to the length of your video.</p>
        ) : (
          <p role="status" className="h-15 pt-2 text-muted">
            {sent < 100 ? `Uploading ${sent}%` : "Processing…"}
          </p>
        )}
        <button type="button" disabled={sent !== null} onClick={() => chooser.current!.click()} className={`${file ? secondary : primary} mt-5`}>
          {file ? "Replace file" : "Select file"}
        </button>
        <input
          ref={chooser}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => {
            if (e.target.files?.[0]) setFile(e.target.files[0]);
            e.target.value = "";
          }}
        />
      </div>
    </StudioDialog>
  );
}
