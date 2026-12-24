import { useEffect, useSyncExternalStore } from "react";
import { toast } from "@/components/Toast";
import type { ChannelRef } from "@/lib/session";

export type DownloadVideo = {
  id: string;
  title: string;
  duration: number;
  views: number;
  publishedAt: number;
  thumbnail: string;
  channel: ChannelRef;
  collaborators?: ChannelRef[];
};

export type Rung = { quality: number; inf: string; url: string; playlist: string; files: string[]; bytes: number };
type Caption = { lang: string; label: string; url: string; auto: boolean };
export type Options = { setting: string; rungs: Rung[]; captions: Caption[] };

export type Download = DownloadVideo & {
  key: string;
  user: string;
  quality: number;
  inf: string;
  url: string;
  playlist: string;
  files: string[];
  captions: Caption[];
  total: number;
  done: number;
  state: "downloading" | "paused" | "done";
  savedAt: number;
};

export const QUALITY_LABELS: Record<number, string> = { 1080: "Full HD (1080p)", 720: "High (720p)", 360: "Medium (360p)", 144: "Low (144p)" };

export const formatSize = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${(bytes / 1e6).toFixed(1)} MB`);

export const percent = (d: Download) => Math.min(100, Math.floor((d.done / Math.max(1, d.total)) * 100));

let opening: Promise<IDBDatabase> | null = null;

function db() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("yt-downloads", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("videos", { keyPath: "key" }).createIndex("user", "user");
      req.result.createObjectStore("files");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}

const wrap = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("aborted"));
  });

const fileRange = (key: string) => IDBKeyRange.bound(`${key}/`, `${key}/\uffff`);

const records = new Map<string, Download>();
const loading = new Map<string, Promise<void>>();
const loaded = new Set<string>();
const running = new Set<string>();
const lists = new Map<string, Download[]>();
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function emit(key?: string) {
  lists.clear();
  for (const listener of listeners) listener();
  if (key) channel?.postMessage(key);
}

async function getRecord(key: string) {
  const d = await db();
  return ((await wrap(d.transaction("videos").objectStore("videos").get(key))) as Download | undefined) ?? null;
}

function boot() {
  if (channel) return;
  channel = new BroadcastChannel("yt-downloads");
  channel.onmessage = async (e: MessageEvent<string>) => {
    const rec = await getRecord(e.data);
    if (rec) records.set(e.data, rec);
    else records.delete(e.data);
    lists.clear();
    for (const listener of listeners) listener();
  };
  window.addEventListener("online", () => {
    for (const rec of records.values()) if (rec.state !== "done") void run(rec.key);
  });
}

function load(user: string) {
  boot();
  let p = loading.get(user);
  if (!p) {
    p = (async () => {
      const d = await db();
      const rows = (await wrap(d.transaction("videos").objectStore("videos").index("user").getAll(user))) as Download[];
      for (const rec of rows) records.set(rec.key, rec);
      loaded.add(user);
      emit();
      for (const rec of rows) if (rec.state !== "done") void run(rec.key);
    })();
    loading.set(user, p);
  }
  return p;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function listFor(user: string | null) {
  if (!user || !loaded.has(user)) return null;
  let list = lists.get(user);
  if (!list) {
    list = [...records.values()].filter((r) => r.user === user).sort((a, b) => b.savedAt - a.savedAt);
    lists.set(user, list);
  }
  return list;
}

export function useDownloads(user: string | null) {
  useEffect(() => {
    if (user) void load(user);
  }, [user]);
  return useSyncExternalStore(subscribe, () => listFor(user), () => null);
}

export function useDownload(user: string | null, id: string) {
  useEffect(() => {
    if (user) void load(user);
  }, [user]);
  return useSyncExternalStore(subscribe, () => (user ? (records.get(`${user}/${id}`) ?? null) : null), () => null);
}

async function save(rec: Download) {
  const d = await db();
  const tx = d.transaction("videos", "readwrite");
  tx.objectStore("videos").put(rec);
  await finished(tx);
  if (records.has(rec.key)) {
    records.set(rec.key, rec);
    emit(rec.key);
  }
  return rec;
}

async function store(key: string, name: string, blob: Blob, next: Download | null) {
  const d = await db();
  const tx = d.transaction(["files", "videos"], "readwrite");
  const videos = tx.objectStore("videos");
  const check = videos.get(key);
  check.onsuccess = () => {
    if (!check.result) return tx.abort();
    tx.objectStore("files").put(blob, `${key}/${name}`);
    if (next) videos.put(next);
  };
  await finished(tx);
}

async function fetchBlob(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

async function run(key: string) {
  if (running.has(key)) return;
  running.add(key);
  try {
    await navigator.locks.request(`yt-download:${key}`, { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      let rec = await getRecord(key);
      if (!rec || rec.state === "done") return;
      const d = await db();
      const have = new Set((await wrap(d.transaction("files").objectStore("files").getAllKeys(fileRange(key)))) as string[]);
      if (rec.state !== "downloading") rec = await save({ ...rec, state: "downloading" });
      const base = new URL(rec.url, location.origin);
      for (const name of rec.files) {
        if (have.has(`${key}/${name}`)) continue;
        const blob = await fetchBlob(new URL(name, base).href);
        if (!records.has(key)) return;
        rec = { ...rec, done: Math.min(rec.total, rec.done + blob.size) };
        await store(key, name, blob, rec);
        if (!records.has(key)) return;
        records.set(key, rec);
        emit(key);
      }
      const extras: [string, string][] = [["thumb", rec.thumbnail], ...rec.captions.map((c): [string, string] => [`captions/${c.lang}`, c.url])];
      for (const [name, url] of extras) {
        if (have.has(`${key}/${name}`)) continue;
        const blob = await fetchBlob(new URL(url, location.origin).href).catch(() => null);
        if (blob && records.has(key)) await store(key, name, blob, null);
      }
      if (!records.has(key)) return;
      await save({ ...rec, done: rec.total, state: "done" });
      toast("Download complete");
    });
  } catch (e) {
    const rec = records.get(key);
    if (rec && e instanceof TypeError) {
      await save({ ...rec, state: "paused" }).catch(() => {});
      if (navigator.onLine) setTimeout(() => void run(key), 5000);
    } else if (rec) {
      await removeDownload(rec.user, rec.id);
      toast("Download failed. Try again later.");
    }
  } finally {
    running.delete(key);
  }
}

export async function startDownload(user: string, video: DownloadVideo, rung: Rung, captions: Caption[]) {
  boot();
  await load(user);
  const key = `${user}/${video.id}`;
  if (records.has(key)) return;
  const rec: Download = {
    ...video,
    key,
    user,
    quality: rung.quality,
    inf: rung.inf,
    url: rung.url,
    playlist: rung.playlist,
    files: rung.files,
    captions,
    total: rung.bytes,
    done: 0,
    state: "downloading",
    savedAt: Date.now(),
  };
  records.set(key, rec);
  await save(rec);
  void run(key);
}

export async function removeDownload(user: string, id: string) {
  const key = `${user}/${id}`;
  records.delete(key);
  emit(key);
  const d = await db();
  const tx = d.transaction(["files", "videos"], "readwrite");
  tx.objectStore("videos").delete(key);
  tx.objectStore("files").delete(fileRange(key));
  await finished(tx);
  emit(key);
}

export async function removeAllDownloads(user: string) {
  await load(user);
  for (const rec of [...records.values()]) if (rec.user === user) await removeDownload(user, rec.id);
}

export function pickRung(rungs: Rung[], setting: string) {
  const max = Number(setting) || 720;
  return rungs.find((r) => r.quality <= max) ?? rungs[rungs.length - 1];
}

export async function storedFile(user: string, id: string, name: string) {
  const d = await db().catch(() => null);
  if (!d) return null;
  return ((await wrap(d.transaction("files").objectStore("files").get(`${user}/${id}/${name}`))) as Blob | undefined) ?? null;
}

export async function offlineSource(user: string, id: string) {
  const key = `${user}/${id}`;
  const rec = await getRecord(key).catch(() => null);
  if (!rec || rec.state !== "done") return null;
  const d = await db();
  const files = d.transaction("files").objectStore("files");
  const blobs = (await Promise.all(rec.files.map((name) => wrap(files.get(`${key}/${name}`))))) as (Blob | undefined)[];
  if (blobs.some((b) => !b)) return null;
  const urls = new Map(rec.files.map((name, i) => [name, URL.createObjectURL(blobs[i]!)]));
  const media = rec.playlist
    .split("\n")
    .map((line) => {
      const t = line.trim();
      if (t.startsWith("#EXT-X-MAP:")) return t.replace(/URI="([^"]+)"/, (_, uri: string) => `URI="${urls.get(uri) ?? uri}"`);
      return t && !t.startsWith("#") ? (urls.get(t) ?? t) : line;
    })
    .join("\n");
  const type = { type: "application/vnd.apple.mpegurl" };
  const mediaUrl = URL.createObjectURL(new Blob([media], type));
  const url = URL.createObjectURL(new Blob([`#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-STREAM-INF:${rec.inf}\n${mediaUrl}\n`], type));
  const all = [...urls.values(), mediaUrl, url];
  return { url, revoke: () => all.forEach((u) => URL.revokeObjectURL(u)) };
}
