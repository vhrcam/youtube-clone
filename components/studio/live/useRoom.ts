import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { changeStream } from "@/lib/actions/broadcast";
import { type Health, NO_DATA, type RoomStream, type StreamSettings } from "@/lib/streamTypes";
import { healthNotes, sameHealth } from "./StreamHealth";

function useClock(start: number, on: boolean) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}

export function useRoom(stream: RoomStream, start: number, initial: Health) {
  const router = useRouter();
  const [phase, setPhase] = useState(stream.live);
  const [startedAt, setStartedAt] = useState(stream.startedAt);
  const [settings, setSettings] = useState(stream.settings);
  const [health, setHealth] = useState(initial);
  const [notes, setNotes] = useState(() => healthNotes(initial, start));
  const latest = useRef(initial);
  const connected = health.status !== "noData";
  const now = useClock(start, connected || phase === "live");

  const onEvent = (event: string, data: unknown) => {
    if (event === "health") {
      const next = data as Health;
      if (!sameHealth(latest.current, next)) setNotes((list) => [...healthNotes(next, Date.now()), ...list].slice(0, 40));
      latest.current = next;
      setHealth(next);
    } else if (event === "started") {
      setPhase("live");
      setStartedAt((data as { at: number }).at);
    } else if (event === "ended") {
      setPhase("ended");
      setHealth(NO_DATA);
    }
  };

  const change = (patch: Partial<StreamSettings>) => {
    setSettings({ ...settings, ...patch });
    void changeStream(stream.id, patch).then(setSettings);
  };

  const leave = () => {
    router.push(`/studio/live/${stream.settings.source === "webcam" ? "webcam" : "stream"}`);
    router.refresh();
  };

  return { phase, startedAt, settings, health, notes, connected, now, onEvent, change, onEdited: () => router.refresh(), onFinished: leave };
}
