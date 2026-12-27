"use client";

import { useCan } from "./Access";
import { openUpload } from "./events";
import { primary } from "./styles";

export default function UploadButton() {
  if (!useCan("edit")) return null;
  return (
    <button onClick={() => openUpload()} className={primary}>
      Upload videos
    </button>
  );
}
