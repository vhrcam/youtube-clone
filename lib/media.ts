import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { run } from "./db";

export const UPLOADS = path.join(process.cwd(), "uploads");
export const VIDEOS = path.join(UPLOADS, "videos");
export const videoDir = (id: string) => path.join(VIDEOS, id);
export const audioFile = (id: string) => path.join(UPLOADS, "audio", `${id}.mp3`);
export const MAX_IMAGE = 10 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif", "image/avif"]);

export type Media = { id: string; url: string; width: number; height: number };

export const mediaUrl = (id: string | null | undefined) => (id ? `/media/${id}` : null);

type Fit = { width: number; height: number; cover?: boolean; alpha?: boolean };

export async function saveUpload(file: File, ownerId: string, fit?: Fit): Promise<Media> {
  if (!TYPES.has(file.type) || file.size > MAX_IMAGE) throw new Error("This file type isn't supported.");
  return saveImage(Buffer.from(await file.arrayBuffer()), ownerId, fit);
}

export async function saveImage(input: Buffer, ownerId: string | null, fit: Fit = { width: 2048, height: 2048 }, folder?: string): Promise<Media> {
  const sharp = (await import("sharp")).default;
  const id = randomUUID();
  const resized = sharp(input)
    .rotate()
    .resize({ width: fit.width, height: fit.height, fit: fit.cover ? "cover" : "inside", withoutEnlargement: !fit.cover });
  const { data, info } = await (fit.alpha ? resized.png() : resized.flatten({ background: "#ffffff" }).jpeg({ quality: 85, mozjpeg: true })).toBuffer({ resolveWithObject: true });
  const dir = folder ?? new Date().toISOString().slice(0, 7);
  await mkdir(path.join(UPLOADS, dir), { recursive: true });
  const rel = `${dir}/${id}.${fit.alpha ? "png" : "jpg"}`;
  await writeFile(path.join(UPLOADS, rel), data);
  await run("insert into media (id, owner_id, path, mime, width, height, created_at) values (?, ?, ?, ?, ?, ?, ?)", [
    id,
    ownerId,
    rel,
    fit.alpha ? "image/png" : "image/jpeg",
    info.width,
    info.height,
    Date.now(),
  ]);
  return { id, url: `/media/${id}`, width: info.width, height: info.height };
}

export async function mediaFile(id: string) {
  const { rows } = await run("select path, mime from media where id = ?", [id]);
  const r = rows[0];
  return r ? { file: path.join(UPLOADS, r.path as string), mime: r.mime as string } : null;
}
