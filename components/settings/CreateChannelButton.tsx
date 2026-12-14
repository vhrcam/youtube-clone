"use client";

import { openCreateChannel } from "@/components/channel/CreateChannel";

export default function CreateChannelButton() {
  return (
    <button onClick={() => openCreateChannel()} className="h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
      Create a channel
    </button>
  );
}
