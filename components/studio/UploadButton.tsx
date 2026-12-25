"use client";

import { Icon } from "@/components/icons";
import { useCan } from "./Access";
import { openUpload } from "./events";
import { primary } from "./styles";

export default function UploadButton({ icon = false }: { icon?: boolean }) {
  if (!useCan("edit")) return null;
  return icon ? (
    <button aria-label="Upload videos" title="Upload videos" onClick={openUpload} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
      <Icon name="upload" />
    </button>
  ) : (
    <button onClick={openUpload} className={primary}>
      Upload videos
    </button>
  );
}
