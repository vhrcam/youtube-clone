"use server";

import { run } from "../db";
import { newId } from "../ids";
import { saveUpload } from "../media";
import { viewer } from "../session";
import { ownedVideo } from "../studio";

async function partner() {
  const me = await viewer();
  if (!me?.channel) return null;
  const { rows } = await run("select partner from channels where id = ?", [me.channel.id]);
  return rows[0]?.partner === "partner" ? me : null;
}

export async function createProduct(form: FormData) {
  const me = await partner();
  if (!me?.channel) return { error: "Shopping is only for channels in the YouTube Partner Program" };
  const title = String(form.get("title") ?? "").trim().slice(0, 150);
  const price = Math.round(Number(form.get("price")) * 100);
  const url = String(form.get("url") ?? "").trim();
  const file = form.get("image");
  if (!title) return { error: "Add a product name" };
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) return { error: "Enter a price" };
  if (url && !/^https:\/\/[^\s]+$/.test(url)) return { error: "Product links have to start with https://" };
  if (!(file instanceof File) || !file.size) return { error: "Add a product image" };
  const image = await saveUpload(file, me.id, { width: 1200, height: 1200 }).catch(() => null);
  if (!image) return { error: "That image type isn't supported" };
  const { rows } = await run("select currency from channels where id = ?", [me.channel.id]);
  await run("insert into products (id, channel_id, title, description, price_cents, currency, image_id, url, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
    newId(),
    me.channel.id,
    title,
    String(form.get("description") ?? "").slice(0, 2000),
    price,
    (rows[0]?.currency as string) ?? "USD",
    image.id,
    url || null,
    Date.now(),
  ]);
  return {};
}

export async function deleteProduct(id: string) {
  const me = await viewer();
  if (!me?.channel) return;
  await run("delete from products where id = ? and channel_id = ?", [id, me.channel.id]);
}

export async function setVideoProducts(videoId: string, productIds: string[]) {
  const me = await viewer();
  if (!me?.channel || !(await ownedVideo(videoId, me.id))) return { error: "Video not found" };
  const { rows } = await run(`select id from products where channel_id = ? and id in (${productIds.map(() => "?").join(", ") || "''"})`, [me.channel.id, ...productIds]);
  const mine = productIds.filter((id) => rows.some((r) => r.id === id)).slice(0, 30);
  await run("delete from video_products where video_id = ?", [videoId]);
  for (const [position, id] of mine.entries()) await run("insert into video_products (video_id, product_id, position) values (?, ?, ?)", [videoId, id, position]);
  return {};
}
