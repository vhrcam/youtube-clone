"use server";

import { refresh } from "next/cache";
import { run } from "../db";
import { movieFor } from "../movies";
import type { MovieRight } from "../movieTypes";
import { recordPurchase } from "../purchases";
import { viewer } from "../session";

export async function getMovie(videoId: string, kind: MovieRight): Promise<{ error: string } | { ok: true }> {
  const me = await viewer();
  if (!me) return { error: "Sign in to continue" };
  const found = await movieFor(videoId, me.id);
  const price = found?.movie[kind];
  if (!found || price == null) return { error: "This movie isn't for sale" };
  if (found.owned && (found.owned.kind === "buy" || kind === "rent")) return { error: found.owned.kind === "buy" ? "You already own this movie" : "You already rented this movie" };
  const { rows } = await run("select title, channel_id from videos where id = ? and status = 'ready' and visibility = 'public'", [videoId]);
  if (!rows[0]) return { error: "This movie isn't available" };
  const now = Date.now();
  await run(
    `insert into movie_rights (user_id, video_id, kind, bought_at) values (?, ?, ?, ?)
     on conflict (user_id, video_id) do update set kind = excluded.kind, bought_at = excluded.bought_at, started_at = null`,
    [me.id, videoId, kind, now],
  );
  await recordPurchase({ userId: me.id, kind: kind === "buy" ? "movie_buy" : "movie_rent", item: rows[0].title as string, amount: price, channelId: rows[0].channel_id as string, videoId, at: now });
  refresh();
  return { ok: true };
}

export async function startRental(videoId: string) {
  const me = await viewer();
  if (!me) return;
  const found = await movieFor(videoId, me.id);
  if (found?.owned?.kind !== "rent") return;
  await run("update movie_rights set started_at = ? where user_id = ? and video_id = ? and started_at is null", [Date.now(), me.id, videoId]);
  refresh();
}
