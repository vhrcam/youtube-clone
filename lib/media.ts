import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { placeholders, run } from "./db";
import path from "./path";

export const UPLOADS = path.join(process.cwd(), "uploads");
export const VIDEOS = path.join(UPLOADS, "videos");
export const videoDir = (id: string) => path.join(VIDEOS, id);
export const audioFile = (id: string) => path.join(UPLOADS, "audio", `${id}.mp3`);
const MAX_IMAGE = 50 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif", "image/avif"]);

export type Media = { id: string; url: string; width: number; height: number };

export const mediaUrl = (id: string | null | undefined) => (id ? `/media/${id}` : null);

type Fit = { width: number; height: number; cover?: boolean; alpha?: boolean; animated?: boolean };

export async function saveUpload(file: File, ownerId: string, fit?: Fit): Promise<Media> {
  if (!TYPES.has(file.type) || file.size > MAX_IMAGE) throw new Error("This file type isn't supported.");
  return saveImage(Buffer.from(await file.arrayBuffer()), ownerId, fit);
}

export async function readThumbnail(file: unknown): Promise<{ error: string } | { image: Buffer }> {
  if (!(file instanceof File) || !/^image\/(jpeg|png|gif|webp)$/.test(file.type)) return { error: "Choose a JPG, PNG or GIF image" };
  return file.size > MAX_IMAGE ? { error: "File is larger than 50MB" } : { image: Buffer.from(await file.arrayBuffer()) };
}

export async function saveImage(input: Buffer, ownerId: string | null, fit: Fit = { width: 2048, height: 2048 }, folder?: string): Promise<Media> {
  const sharp = (await import("sharp")).default;
  const id = randomUUID();
  const [ext, mime] = fit.animated ? ["webp", "image/webp"] : fit.alpha ? ["png", "image/png"] : ["jpg", "image/jpeg"];
  const source = fit.animated ? sharp(input, { animated: true }) : sharp(input).rotate();
  const resized = source.resize({ width: fit.width, height: fit.height, fit: fit.cover ? "cover" : "inside", withoutEnlargement: !fit.cover });
  const encoded = fit.animated ? resized.webp({ quality: 80 }) : fit.alpha ? resized.png() : resized.flatten({ background: "#ffffff" }).jpeg({ quality: 85, mozjpeg: true });
  const { data, info } = await encoded.toBuffer({ resolveWithObject: true });
  const height = info.pageHeight ?? info.height;
  const dir = folder ?? new Date().toISOString().slice(0, 7);
  await mkdir(path.join(UPLOADS, dir), { recursive: true });
  const rel = `${dir}/${id}.${ext}`;
  await writeFile(path.join(UPLOADS, rel), data);
  await run("insert into media (id, owner_id, path, mime, width, height, created_at) values (?, ?, ?, ?, ?, ?, ?)", [
    id,
    ownerId,
    rel,
    mime,
    info.width,
    height,
    Date.now(),
  ]);
  return { id, url: `/media/${id}`, width: info.width, height };
}

export async function deleteMedia(ids: string[]) {
  if (!ids.length) return;
  const { rows } = await run(`delete from media where id in (${placeholders(ids.length)}) returning path`, ids);
  await Promise.all(rows.map((r) => rm(path.join(UPLOADS, r.path as string), { force: true })));
}

export async function mediaFile(id: string) {
  const { rows } = await run("select path, mime from media where id = ?", [id]);
  const r = rows[0];
  return r ? { file: path.join(UPLOADS, r.path as string), mime: r.mime as string } : null;
}
