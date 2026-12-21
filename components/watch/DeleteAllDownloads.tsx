"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { removeAllDownloads, useDownloads } from "./downloads";
import { Confirm } from "./Modal";

export default function DeleteAllDownloads({ user }: { user: string }) {
  const list = useDownloads(user);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        disabled={!list?.length}
        onClick={() => setOpen(true)}
        className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover disabled:text-muted disabled:hover:bg-transparent"
      >
        Delete all downloads
      </button>
      {open && (
        <Confirm
          title="Delete all downloads?"
          action="Delete"
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await removeAllDownloads(user);
            toast("All downloads deleted");
          }}
        >
          <p>All videos you downloaded will be removed from this device.</p>
        </Confirm>
      )}
    </>
  );
}
