"use client";

import { useRouter } from "next/navigation";
import { openCreateChannel } from "@/components/channel/CreateChannel";

export default function CreateChannelButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        if (await openCreateChannel()) router.refresh();
      }}
      className="text-sm leading-5 text-blue"
    >
      Create a channel
    </button>
  );
}
