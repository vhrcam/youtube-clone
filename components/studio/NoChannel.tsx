"use client";

import { openCreateChannel } from "@/components/channel/CreateChannel";
import { Icon } from "@/components/icons";

export default function NoChannel() {
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <Icon name="yourVideos" size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl">Create a channel to get started</h1>
      <p className="mt-2 text-sm text-muted">You need a channel to upload videos and use YouTube Studio.</p>
      <button onClick={() => openCreateChannel()} className="mt-6 h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
        Create channel
      </button>
    </div>
  );
}
