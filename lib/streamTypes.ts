export type Latency = "normal" | "low" | "ultra";

export const LATENCIES: Record<Latency, { label: string; detail: string; segment: number }> = {
  normal: { label: "Normal latency", detail: "Best quality if you don't plan to interact with viewers", segment: 4 },
  low: { label: "Low latency", detail: "Good for some interaction. Most viewers are less than 10 seconds behind", segment: 2 },
  ultra: { label: "Ultra low-latency", detail: "Best for real-time interaction. Viewers may see more buffering", segment: 1 },
};

export type StreamVisibility = "public" | "members" | "unlisted" | "private";

export type StreamSettings = {
  source: "encoder" | "webcam";
  key: string | null;
  latency: Latency;
  dvr: boolean;
  autoStart: boolean;
  autoStop: boolean;
  unlist: boolean;
  from: { run: number; at: number } | null;
  aired?: StreamVisibility;
  redirect?: string | null;
};

export const NEW_STREAM: StreamSettings = { source: "encoder", key: null, latency: "normal", dvr: true, autoStart: true, autoStop: true, unlist: false, from: null };

export function streamSettings(json: unknown): StreamSettings | null {
  return typeof json === "string" ? { ...NEW_STREAM, ...(JSON.parse(json) as Partial<StreamSettings>) } : null;
}

export type ChatWho = "anyone" | "subscribers" | "members";
export type StreamForm = { title: string; description: string; category: string; visibility: StreamVisibility; at: number | null; who: ChatWho; slow: number; reactions: boolean; redirect: string | null };

export type RoomStream = StreamForm & {
  id: string;
  thumbnail: string;
  live: "upcoming" | "live" | "ended";
  startedAt: number | null;
  endedAt: number | null;
  views: number;
  likes: number;
  watching: number;
  settings: StreamSettings;
};

export type LiveStats = { points: { at: number; viewers: number }[]; peak: number; views: number; likes: number; messages: number; averageView: number; subscribers: number; seconds: number };

export type StreamKey = { id: string; name: string; key: string };

export type Issue = { type: string; severity: "warning" | "error"; reason: string; text: string };

export type Health = {
  status: "good" | "ok" | "bad" | "noData";
  since: number | null;
  issues: Issue[];
  software: string;
  video: { codec: string; width: number; height: number; fps: number; kbps: number; keyframe: number } | null;
  audio: { codec: string; kbps: number; rate: number; channels: number } | null;
};

export const NO_DATA: Health = { status: "noData", since: null, issues: [], software: "", video: null, audio: null };

const BITRATES: [height: number, fps: number, minimum: number, recommended: number][] = [
  [2160, 60, 14, 50],
  [2160, 30, 11, 42],
  [1440, 60, 8, 34],
  [1440, 30, 7, 21],
  [1080, 60, 6, 17],
  [1080, 30, 5, 14],
  [720, 60, 3, 8],
  [720, 30, 3, 8],
  [0, 0, 0.4, 4],
];

export function bitrates(height: number, fps: number) {
  const [, , minimum, recommended] = BITRATES.find(([h, f]) => height >= h && fps > f * 0.6) ?? BITRATES[BITRATES.length - 1];
  return { minimum: minimum * 1000, recommended: recommended * 1000 };
}

export const STARVED: Issue = {
  type: "videoIngestionStarved",
  severity: "error",
  reason: "Video output low",
  text: "YouTube is not receiving enough video to maintain smooth streaming. As such, viewers will experience buffering.",
};

const kbps = (n: number) => `${Math.round(n).toLocaleString("en-US")} Kbps`;

export function findIssues(h: Pick<Health, "video" | "audio">, speed: number): Issue[] {
  const issues: Issue[] = [];
  const add = (type: string, severity: Issue["severity"], reason: string, text: string) => issues.push({ type, severity, reason, text });
  const { video, audio } = h;
  if (!video) add("noVideoStream", "error", "No video", "The stream doesn't contain any video. Check the video source in your encoder.");
  else {
    const { minimum, recommended } = bitrates(Math.min(video.width, video.height), video.fps);
    if (!video.codec) add("videoCodec", "error", "Bad video settings", "Please correct the video codec. The current codec is unsupported. Set the video codec to H.264.");
    if (speed < 0.85) issues.push(STARVED);
    else if (video.kbps < minimum)
      add("bitrateLow", "warning", "Video output low", `The stream's current bitrate (${kbps(video.kbps)}) is lower than the recommended bitrate. We recommend that you use a stream bitrate of ${kbps(recommended)}.`);
    if (video.keyframe > 4.2)
      add(
        video.keyframe > 8 ? "gopSizeLong" : "gopSizeOver",
        video.keyframe > 8 ? "error" : "warning",
        video.keyframe > 8 ? "Bad video settings" : "Check video settings",
        `Please use a keyframe frequency of four seconds or less. Currently, keyframes are not being sent often enough, which can cause buffering. The current keyframe frequency is ${video.keyframe.toFixed(1)} seconds.`,
      );
    if (video.fps > 62) add("frameRateHigh", "warning", "Framerate high", "Please set the framerate to 60 fps or less.");
  }
  if (!audio) add("noAudioStream", "warning", "No audio", "The stream doesn't contain any audio. Check the audio source in your encoder.");
  else {
    if (!audio.codec) add("audioCodec", "error", "Check audio settings", "Please correct the audio codec. The current codec is unsupported. Set the audio codec to AAC or MP3.");
    if (audio.kbps < 90) add("audioBitrateLow", "warning", "Check audio settings", `The audio stream's current bitrate (${kbps(audio.kbps)}) is lower than the recommended bitrate. We recommend that you use an audio stream bitrate of 128 Kbps.`);
    if (audio.rate && audio.rate !== 44100 && audio.rate !== 48000) add("audioSampleRate", "warning", "Check audio settings", "Please correct the audio sample rate. We recommend 44.1 KHz or 48 KHz.");
  }
  return issues;
}
