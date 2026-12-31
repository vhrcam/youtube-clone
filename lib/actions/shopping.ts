"use server";

import { access } from "../access";
import { run } from "../db";
import { newId } from "../ids";
import { saveUpload } from "../media";
import { studioVideo } from "../studio";

async function partner() {
  const me = await access("edit");
  if (!me) return null;
  const { rows } = await run("select partner, commerce_terms_at from channels where id = ?", [me.channel.id]);
  return rows[0]?.partner === "partner" && rows[0].commerce_terms_at != null ? me : null;
}

export async function createProduct(form: FormData) {
  const me = await partner();
  if (!me) return { error: "Accept the Commerce Product Module in Earn to use Shopping" };
  const title = String(form.get("title") ?? "").trim().slice(0, 150);
  const price = Math.round(Number(form.get("price")) * 100);
  const url = String(form.get("url") ?? "").trim();
  const file = form.get("image");
  if (!title) return { error: "Add a product name" };
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) return { error: "Enter a price" };
  if (url && !/^https:\/\/[^\s]+$/.test(url)) return { error: "Product links have to start with https://" };
  if (!(file instanceof File) || !file.size) return { error: "Add a product image" };
  const image = await saveUpload(file, me.ownerId, { width: 1200, height: 1200 }).catch(() => null);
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
  const me = await access("edit");
  if (me) await run("delete from products where id = ? and channel_id = ?", [id, me.channel.id]);
}

export async function setVideoProducts(videoId: string, productIds: string[]) {
  const video = await studioVideo(videoId);
  if (!video) return { error: "Video not found" };
  const { rows } = await run(`select id from products where channel_id = ? and id in (${productIds.map(() => "?").join(", ") || "''"})`, [video.channel_id, ...productIds]);
  const mine = productIds.filter((id) => rows.some((r) => r.id === id)).slice(0, 30);
  await run("delete from video_products where video_id = ?", [videoId]);
  for (const [position, id] of mine.entries()) await run("insert into video_products (video_id, product_id, position) values (?, ?, ?)", [videoId, id, position]);
  return {};
}
