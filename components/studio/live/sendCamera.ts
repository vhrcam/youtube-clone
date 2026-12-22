const TYPES = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
const CHUNK_MS = 1000;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function sendCamera(id: string, stream: MediaStream) {
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const { width = 1280, height = 720, frameRate = 30 } = stream.getVideoTracks()[0]?.getSettings() ?? {};
  const mp4 = Boolean(mimeType?.startsWith("video/mp4"));
  const shape = { type: mp4 ? "mp4" : "webm", codec: mp4 ? "H.264" : "VP8", width: String(width), height: String(height), fps: String(frameRate), ...(stream.getAudioTracks().length ? { audio: "1" } : {}) };
  let recorder: MediaRecorder | null = null;
  let session = "";
  let queue = Promise.resolve();
  let over = false;

  const address = (params: Record<string, string>) => `/api/live/${id}/ingest?${new URLSearchParams({ session, ...params })}`;

  const upload = async (mine: string, n: number, chunk: Blob) => {
    while (!over && mine === session) {
      const res = await fetch(address({ n: String(n), ...shape }), { method: "POST", body: chunk }).catch(() => null);
      if (res?.ok) return;
      if (res?.status === 409) return begin();
      if (res && res.status < 500) over = true;
      else await pause(1000);
    }
  };

  const begin = () => {
    if (recorder && recorder.state !== "inactive") recorder.stop();
    if (over || !stream.active) return;
    session = crypto.randomUUID();
    const mine = session;
    let n = 0;
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000, audioBitsPerSecond: 128_000 });
    recorder.ondataavailable = ({ data }) => {
      if (!data.size) return;
      const at = n++;
      queue = queue.then(() => upload(mine, at, data));
    };
    recorder.start(CHUNK_MS);
  };

  begin();

  return {
    async finish() {
      const last = recorder;
      if (last && last.state !== "inactive") {
        await new Promise<void>((resolve) => {
          last.onstop = () => resolve();
          last.stop();
        });
      }
      await Promise.race([queue, pause(5000)]);
      over = true;
    },
    cancel() {
      if (over) return;
      over = true;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      navigator.sendBeacon(address({ end: "1" }));
    },
  };
}
