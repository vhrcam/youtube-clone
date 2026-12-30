import "server-only";
import { type ChildProcessByStdio, spawn } from "node:child_process";
import { createWriteStream, mkdirSync, rmSync, writeFileSync, type WriteStream } from "node:fs";
import type { Readable, Writable } from "node:stream";
import { AUDIO, flvHeader, flvTag, readTag, type Tag, VIDEO } from "./flv";
import { publish } from "./live";
import { videoDir } from "./media";
import path from "./path";
import type { Metadata, Publisher } from "./rtmp";
import { findIssues, type Health, LATENCIES, type Latency, NO_DATA, STARVED } from "./streamTypes";
import { FFMPEG, LADDER } from "./transcode";

const CAMERA_IDLE_MS = 8000;
const CAMERA_AUDIO_KBPS = 128;

export const liveDir = (id: string) => path.join(videoDir(id), "live");

export const runsIn = (names: string[]) => names.map(Number).filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b);

type Source = { format: "flv" | "matroska" | "mp4"; width: number; height: number; fps: number; audio: boolean };

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

function liveArgs(source: Source, dir: string, seconds: number) {
  const short = Math.min(source.width, source.height);
  const fits = LADDER.filter((r) => r.p <= short);
  const rungs = (fits.length ? fits : LADDER.slice(-1)).map((r) => ({ ...r, name: `${r.p}p`, fps: source.fps > 32 ? (r.p >= 720 ? Math.min(60, source.fps) : 30) : source.fps }));
  const filters = [
    `[0:v]split=${rungs.length}${rungs.map((_, i) => `[i${i}]`).join("")}`,
    ...rungs.map((r, i) => {
      const long = even((r.p * Math.max(source.width, source.height)) / short);
      const [w, h] = source.width >= source.height ? [long, r.p] : [r.p, long];
      return `[i${i}]fps=${r.fps},scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bicubic,pad=${w}:${h}:-1:-1,setsar=1,format=yuv420p[v${i}]`;
    }),
    ...(source.audio ? [`[0:a]aresample=48000:async=1000,asplit=${rungs.length}${rungs.map((_, i) => `[a${i}]`).join("")}`] : []),
  ];
  const args = ["-v", "error", "-nostats", "-f", source.format, "-analyzeduration", "2000000", "-probesize", "10000000", "-i", "pipe:0", "-filter_complex", filters.join(";")];
  rungs.forEach((r, i) => {
    args.push("-map", `[v${i}]`, ...(source.audio ? ["-map", `[a${i}]`] : []));
    args.push(`-b:v:${i}`, `${r.kbps}k`, `-maxrate:v:${i}`, `${Math.round(r.kbps * 1.2)}k`, `-bufsize:v:${i}`, `${r.kbps * 2}k`, `-g:v:${i}`, String(Math.ceil(r.fps * seconds)));
  });
  args.push("-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high", "-sc_threshold", "0", "-force_key_frames", `expr:gte(t,n_forced*${seconds})`);
  if (source.audio) args.push("-c:a", "aac", "-b:a", "128k", "-ac", "2");
  args.push(
    "-f", "hls", "-hls_time", String(seconds), "-hls_list_size", "0", "-hls_playlist_type", "event",
    "-hls_segment_type", "fmp4", "-hls_flags", "independent_segments+temp_file", "-hls_fmp4_init_filename", "init.mp4",
    "-hls_segment_filename", path.join(dir, "%v", "%05d.m4s"), "-master_pl_name", "master.m3u8",
    "-var_stream_map", rungs.map((r, i) => `v:${i},${source.audio ? `a:${i},` : ""}name:${r.name}`).join(" "),
    path.join(dir, "%v", "index.m3u8"),
  );
  return { args, rungs };
}

class Run {
  readonly n = Date.now();
  readonly dir: string;
  clock = 0;
  alive = true;
  readonly closed: Promise<void>;
  private child: ChildProcessByStdio<Writable, null, Readable>;
  private file: WriteStream | null = null;
  private recordedFrom = 0;

  constructor(
    private id: string,
    source: Source,
    seconds: number,
  ) {
    this.dir = path.join(liveDir(id), String(this.n));
    const { args, rungs } = liveArgs(source, this.dir, seconds);
    for (const r of rungs) mkdirSync(path.join(this.dir, r.name), { recursive: true });
    writeFileSync(path.join(this.dir, "run.json"), JSON.stringify({ seconds, fps: Object.fromEntries(rungs.map((r) => [r.name, r.fps])) }));
    this.child = spawn(FFMPEG, args, { stdio: ["pipe", "ignore", "pipe"] });
    let errors = "";
    this.child.stderr.on("data", (chunk: Buffer) => (errors = (errors + chunk.toString()).slice(-2000)));
    this.child.stdin.on("error", () => {});
    this.closed = new Promise((resolve) => {
      const end = (problem?: string) => {
        if (problem) console.error(`live ${id} run ${this.n}: ${problem}`);
        this.alive = false;
        resolve();
      };
      this.child.on("error", (e) => end(e.message));
      this.child.on("close", (code) => end(code ? errors.trim() || `ffmpeg exited with ${code}` : undefined));
    });
  }

  write(data: Buffer, recorded = data) {
    if (this.alive && this.child.stdin.writableLength < 64 * 1024 * 1024) this.child.stdin.write(data);
    this.file?.write(recorded);
  }

  writeTags(tags: Tag[], header = Buffer.alloc(0)) {
    const from = this.recordedFrom;
    const rebased = from && this.file ? Buffer.concat(tags.filter((t) => t.time >= from).map((t) => flvTag({ ...t, time: t.time - from }))) : undefined;
    this.write(Buffer.concat([header, ...tags.map(flvTag)]), rebased);
  }

  get recording() {
    return Boolean(this.file);
  }

  record(extension: string, from = 0, first?: Buffer) {
    this.file = createWriteStream(path.join(liveDir(this.id), `rec-${this.n}.${extension}`));
    this.recordedFrom = from;
    if (first) this.file.write(first);
  }

  recordAgain() {
    if (!this.file) return;
    this.file.destroy();
    rmSync(this.file.path, { force: true });
    this.file = null;
  }

  async stop() {
    const file = this.file;
    this.file = null;
    const saved = file && new Promise<void>((resolve) => file.end(resolve));
    this.child.stdin.end();
    const kill = setTimeout(() => this.child.kill("SIGKILL"), 15_000);
    await Promise.all([this.closed, saved]);
    clearTimeout(kill);
  }
}

export type Hooks = { started(id: string): void; lost(id: string): void };

type Feed = { id: string | null; used: boolean; health(): Health };
export type Camera = { type: "webm" | "mp4"; codec: string; width: number; height: number; fps: number; audio: boolean };

type Options = { latency: Latency; live: boolean; recording: boolean; hooks: Hooks };
type Broadcast = Options & { id: string; run: Run | null; feed: Feed | null; timer: ReturnType<typeof setInterval> };

const g = globalThis as typeof globalThis & { __ytIngest?: { broadcasts: Map<string, Broadcast>; encoders: Map<string, EncoderFeed>; chosen: Map<string, string> } };
const state = (g.__ytIngest ??= { broadcasts: new Map(), encoders: new Map(), chosen: new Map() });

export const liveHealth = (id: string): Health => state.broadcasts.get(id)?.feed?.health() ?? NO_DATA;

const announce = (id: string) => publish(`broadcast:${id}`, "health", liveHealth(id));

function open(id: string, options: Options) {
  const known = state.broadcasts.get(id);
  if (known) return Object.assign(known, { ...options, live: known.live || options.live, recording: known.recording || options.recording });
  const broadcast: Broadcast = { ...options, id, run: null, feed: null, timer: setInterval(() => broadcast.feed && announce(id), 2000) };
  state.broadcasts.set(id, broadcast);
  return broadcast;
}

function start(broadcast: Broadcast, source: Source) {
  const run = new Run(broadcast.id, source, LATENCIES[broadcast.latency].segment);
  broadcast.run = run;
  broadcast.hooks.started(broadcast.id);
  return run;
}

function lose(broadcast: Broadcast, feed: Feed) {
  if (broadcast.feed !== feed) return;
  broadcast.feed = null;
  announce(broadcast.id);
  broadcast.hooks.lost(broadcast.id);
}

type Sample = { at: number; type: number; bytes: number; time: number };

const number = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : 0);

export class EncoderFeed implements Publisher, Feed {
  id: string | null = null;
  used = false;
  readonly since = Date.now();
  private meta: Metadata = {};
  private configs = new Map<number, Buffer>();
  private codecs = new Map<number, string>();
  private samples: Sample[] = [];
  private keyAt: number | null = null;
  private keyGap = 0;
  private offset: number | null = null;

  constructor(
    readonly key: string,
    private disconnect: () => void,
  ) {
    state.encoders.get(key)?.drop();
    state.encoders.set(key, this);
  }

  private get broadcast() {
    return this.id ? state.broadcasts.get(this.id) : undefined;
  }

  attach(id: string | null) {
    const before = this.broadcast;
    if (before && before.id !== id) lose(before, this);
    this.id = id;
    this.offset = null;
    if (this.broadcast) {
      this.broadcast.feed = this;
      announce(this.broadcast.id);
    }
  }

  metadata(data: Metadata) {
    this.meta = { ...this.meta, ...data };
  }

  media(tag: Tag) {
    const { config, key, codec } = readTag(tag);
    this.codecs.set(tag.type, codec);
    if (config) this.configs.set(tag.type, tag.data);
    else this.measure(tag, key);
    const broadcast = this.broadcast;
    if (!broadcast) return;
    if (this.offset === null || !broadcast.run?.alive) {
      if (!key || config || tag.type !== VIDEO) return;
      const run = broadcast.run?.alive ? broadcast.run : start(broadcast, this.source());
      const at = run.clock ? run.clock + 40 : 0;
      this.offset = at - tag.time;
      run.writeTags(this.opening(at), run.clock ? undefined : flvHeader(this.codecs.has(AUDIO)));
    }
    const run = broadcast.run!;
    const time = tag.time + this.offset;
    if (time < 0) return;
    if (broadcast.recording && !run.recording && key && !config) run.record("flv", time, Buffer.concat([flvHeader(this.codecs.has(AUDIO)), ...this.opening(0).map(flvTag)]));
    run.writeTags([{ ...tag, time }]);
    run.clock = Math.max(run.clock, time);
  }

  private opening(time: number): Tag[] {
    return [...this.configs].map(([type, data]) => ({ type, time, data }));
  }

  private source(): Source {
    const fps = Math.round(number(this.meta.framerate)) || 30;
    return { format: "flv", width: number(this.meta.width) || 1280, height: number(this.meta.height) || 720, fps: Math.min(60, Math.max(10, fps)), audio: this.codecs.has(AUDIO) };
  }

  private measure(tag: Tag, key: boolean) {
    const at = Date.now();
    this.samples.push({ at, type: tag.type, bytes: tag.data.length, time: tag.time });
    while (this.samples[0].at < at - 10_000) this.samples.shift();
    if (tag.type !== VIDEO || !key) return;
    if (this.keyAt !== null) this.keyGap = Math.max(0, tag.time - this.keyAt) / 1000;
    this.keyAt = tag.time;
  }

  health(): Health {
    const now = Date.now();
    const recent = this.samples.filter((s) => s.at > now - 10_000);
    const seconds = Math.max(1, Math.min(10, (now - this.since) / 1000));
    const of = (type: number) => recent.filter((s) => s.type === type);
    const rate = (list: Sample[]) => (list.reduce((sum, s) => sum + s.bytes, 0) * 8) / 1000 / seconds;
    const [frames, sound] = [of(VIDEO), of(AUDIO)];
    const moved = frames.length ? (frames[frames.length - 1].time - frames[0].time) / 1000 : 0;
    const settled = now - this.since > 6000;
    const found = {
      video: this.codecs.has(VIDEO)
        ? {
            codec: this.codecs.get(VIDEO)!,
            width: number(this.meta.width),
            height: number(this.meta.height),
            fps: Math.round(number(this.meta.framerate) || frames.length / seconds),
            kbps: rate(frames),
            keyframe: Math.max(this.keyGap, this.keyAt !== null && frames.length ? (frames[frames.length - 1].time - this.keyAt) / 1000 : 0),
          }
        : null,
      audio: this.codecs.has(AUDIO)
        ? { codec: this.codecs.get(AUDIO)!, kbps: rate(sound), rate: number(this.meta.audiosamplerate), channels: this.meta.stereo === false || this.meta.audiochannels === 1 ? 1 : 2 }
        : null,
    };
    const issues = settled ? findIssues(found, (moved + 0.5) / seconds) : [];
    const status = issues.some((i) => i.severity === "error") ? "bad" : issues.length ? "ok" : "good";
    return { status, since: this.since, issues, software: String(this.meta.encoder ?? ""), ...found };
  }

  drop() {
    this.closed();
    this.disconnect();
  }

  closed() {
    if (state.encoders.get(this.key) === this) state.encoders.delete(this.key);
    if (this.broadcast) lose(this.broadcast, this);
    this.id = null;
  }
}

export const dropEncoders = () => state.encoders.forEach((feed) => feed.drop());

export const encoderFor = (key: string) => state.encoders.get(key);

export const chosenFor = (key: string) => state.chosen.get(key) ?? "";

export function connectEncoder(key: string, id: string, options: Options) {
  state.chosen.set(key, id);
  const feed = state.encoders.get(key);
  if (feed?.id && feed.id !== id && state.broadcasts.get(feed.id)?.live) return;
  open(id, options);
  if (feed && feed.id !== id) feed.attach(id);
}

class CameraFeed implements Feed {
  id: string | null;
  used = false;
  readonly since = Date.now();
  private next = 0;
  private chunks: { at: number; bytes: number }[] = [];
  private idle: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private broadcast: Broadcast,
    readonly session: string,
    private camera: Camera,
  ) {
    this.id = broadcast.id;
  }

  write(n: number, data: Buffer) {
    const run = this.broadcast.run;
    if (n !== this.next || !run?.alive) return false;
    this.next++;
    const at = Date.now();
    this.chunks = [...this.chunks.filter((c) => c.at > at - 10_000), { at, bytes: data.length }];
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.drop(), CAMERA_IDLE_MS);
    run.write(data);
    return true;
  }

  drop() {
    clearTimeout(this.idle);
    lose(this.broadcast, this);
  }

  health(): Health {
    const now = Date.now();
    const recent = this.chunks.filter((c) => c.at > now - 10_000);
    const kbps = (recent.reduce((sum, c) => sum + c.bytes, 0) * 8) / 1000 / Math.max(1, Math.min(10, (now - this.since) / 1000));
    const late = now - (this.chunks.at(-1)?.at ?? this.since) > 4000;
    const { codec, width, height, fps, audio } = this.camera;
    const sound = audio ? CAMERA_AUDIO_KBPS : 0;
    return {
      status: late ? "bad" : "good",
      since: this.since,
      issues: late ? [STARVED] : [],
      software: "Webcam",
      video: { codec, width, height, fps, kbps: Math.max(0, kbps - sound), keyframe: 0 },
      audio: audio ? { codec: this.camera.type === "mp4" ? "AAC" : "Opus", kbps: sound, rate: 48000, channels: 2 } : null,
    };
  }
}

const cameraFor = (id: string, session: string) => {
  const feed = state.broadcasts.get(id)?.feed;
  return feed && "session" in feed && feed.session === session ? (feed as CameraFeed) : null;
};

export async function connectCamera(id: string, options: Options, session: string, camera: Camera) {
  const broadcast = open(id, options);
  const feed = new CameraFeed(broadcast, session, camera);
  broadcast.feed = feed;
  await broadcast.run?.stop();
  if (broadcast.feed !== feed) return;
  start(broadcast, { ...camera, format: camera.type === "mp4" ? "mp4" : "matroska" }).record(camera.type);
  announce(id);
}

export const cameraChunk = (id: string, session: string, n: number, data: Buffer) => cameraFor(id, session)?.write(n, data) ?? false;

export const dropCamera = (id: string, session: string) => cameraFor(id, session)?.drop();

export function goLive(id: string, whole: boolean) {
  const broadcast = state.broadcasts.get(id);
  if (!broadcast) return null;
  Object.assign(broadcast, { live: true, recording: true });
  if (whole || !broadcast.run) return null;
  broadcast.run.recordAgain();
  return { run: broadcast.run.n, at: broadcast.run.clock / 1000 };
}

export const autoStarts = (id: string) => {
  const feed = state.broadcasts.get(id)?.feed;
  return Boolean(feed && !feed.used);
};

export const connected = (id: string) => Boolean(state.broadcasts.get(id)?.feed);

export async function closeBroadcast(id: string) {
  const broadcast = state.broadcasts.get(id);
  if (!broadcast) return null;
  clearInterval(broadcast.timer);
  state.broadcasts.delete(id);
  const feed = broadcast.feed;
  broadcast.feed = null;
  if (feed) Object.assign(feed, { id: null, used: feed.used || broadcast.live });
  await broadcast.run?.stop();
  return broadcast.run?.n ?? null;
}
