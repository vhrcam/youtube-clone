"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/watch/Modal";
import { setChannelHidden } from "@/lib/actions/account";

export default function HideChannel({ hidden }: { hidden: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const confirm = async () => {
    const res = await setChannelHidden(!hidden);
    if (res.error) return toast(res.error);
    toast(hidden ? "Your channel was restored" : "Your channel is now hidden");
    router.refresh();
  };
  return (
    <>
      <button onClick={() => setOpen(true)} className="text-sm text-blue hover:underline">
        {hidden ? "Restore your channel" : "Hide your channel"}
      </button>
      {open &&
        (hidden ? (
          <Confirm title="Restore your channel?" action="Restore" onConfirm={confirm} onClose={() => setOpen(false)}>
            <p>Your channel name, handle and profile picture will be visible to others again.</p>
            <p>Previously public videos will be set to private. You can change their visibility in YouTube Studio. Previously public playlists will be visible to others.</p>
          </Confirm>
        ) : (
          <Confirm title="Hide your channel?" action="Hide" onConfirm={confirm} onClose={() => setOpen(false)}>
            <p>Your channel, videos, playlists and posts will be hidden from search and other users. Your channel name, handle and profile picture will remain visible only to you.</p>
            <p>You can still watch, like and subscribe, and that activity remains private. You can restore your channel at any time.</p>
          </Confirm>
        ))}
    </>
  );
}
