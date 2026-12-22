"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { setPremiereReminder } from "@/lib/actions/premieres";
import { premieresIn, premiereWhen } from "./premiere";

type Props = { videoId: string; at: number | null; now: number; reminder: boolean | null; stream: string | null; size: { w: number; h: number }; mini: boolean };

export default function PremiereSlate({ videoId, at, now, reminder: initial, stream, size, mini }: Props) {
  const [reminder, setReminder] = useState(initial);
  const left = at == null ? 0 : at - now;
  const base = Math.max(9, Math.min(17, size.w / 85));

  const toggle = async () => {
    const on = !reminder;
    setReminder(on);
    const result = await setPremiereReminder(videoId, on);
    if (result.error) {
      setReminder(!on);
      toast(result.error);
    }
  };

  const text = stream
    ? left > 0
      ? `Live in ${premieresIn(left)}`
      : `Waiting for ${stream}…`
    : left <= 60_000
      ? "Premiere will begin shortly"
      : left < 120_000
        ? "Premieres in 60 seconds"
        : `Premieres in ${premieresIn(left)}`;

  return (
    <div className="absolute bottom-3 left-3 flex items-center rounded-xl bg-[rgba(40,40,40,0.6)] px-1.5" style={{ fontSize: base }}>
      <div className="mx-1.5 my-2.5 leading-[1.3]">
        <div style={{ fontSize: "1.4em" }}>{text}</div>
        {at != null && (
          <div className="font-medium" style={{ fontSize: "1.1em" }}>
            {premiereWhen(at)}
          </div>
        )}
      </div>
      <div className="mx-1.5">
        {reminder !== null && !mini && left > 0 && (
          <button
            className={`flex h-9 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-medium ${reminder ? "bg-white/20 text-white hover:bg-white/30" : "bg-white text-[#0f0f0f] hover:bg-[#d9d9d9]"}`}
            onClick={toggle}
          >
            <Icon name={reminder ? "bellRing" : "bell"} />
            {reminder ? "Reminder on" : "Notify me"}
          </button>
        )}
      </div>
    </div>
  );
}
