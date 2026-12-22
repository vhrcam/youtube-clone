import { useEffect, useState } from "react";

type Kind = "camera" | "mic";

const KEYS: Record<Kind, string> = { camera: "live-camera", mic: "live-mic" };

async function openMedia(picked: Partial<Record<Kind, string>>) {
  const only = (id?: string) => (id ? { exact: id } : undefined);
  const video = { deviceId: only(picked.camera), width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: { deviceId: only(picked.mic) } });
  } catch (e) {
    const name = (e as DOMException).name;
    if (name === "OverconstrainedError" && (picked.camera || picked.mic)) return openMedia({});
    if (name === "NotFoundError") return navigator.mediaDevices.getUserMedia({ video });
    throw e;
  }
}

const problem = (e: unknown) => {
  const name = (e as DOMException)?.name;
  if (name === "NotAllowedError") return "Allow YouTube to use your camera and microphone to go live. Check the camera icon in your browser's address bar.";
  if (name === "NotFoundError") return "We couldn't find a camera. Connect one and try again.";
  if (name === "NotReadableError") return "Another program is using your camera. Close it and try again.";
  return "We couldn't open your camera";
};

export function useCamera(on: boolean) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Partial<Record<Kind, string>>>(() => (typeof localStorage === "undefined" ? {} : { camera: localStorage.getItem(KEYS.camera) ?? undefined, mic: localStorage.getItem(KEYS.mic) ?? undefined }));

  useEffect(() => {
    if (!on) return;
    let current: MediaStream | null = null;
    let over = false;
    const open = async () => {
      if (!navigator.mediaDevices) return setError("Your browser only allows cameras on secure pages. Open Studio on localhost to stream with a webcam.");
      try {
        const media = await openMedia(picked);
        const found = await navigator.mediaDevices.enumerateDevices();
        if (over) return media.getTracks().forEach((t) => t.stop());
        current = media;
        setDevices(found);
        setStream(media);
        setError(null);
      } catch (e) {
        if (!over) setError(problem(e));
      }
    };
    void open();
    return () => {
      over = true;
      current?.getTracks().forEach((t) => t.stop());
    };
  }, [on, picked]);

  return {
    stream: on ? stream : null,
    error,
    cameras: devices.filter((d) => d.kind === "videoinput"),
    mics: devices.filter((d) => d.kind === "audioinput"),
    using: (kind: Kind) => (kind === "camera" ? stream?.getVideoTracks() : stream?.getAudioTracks())?.[0]?.getSettings().deviceId ?? "",
    pick: (kind: Kind, id: string) => {
      localStorage.setItem(KEYS[kind], id);
      setPicked({ ...picked, [kind]: id });
    },
  };
}
