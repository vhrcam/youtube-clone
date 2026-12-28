"use server";

import { forgetBest, savePlay } from "@/lib/playables";
import { ensureViewerKey } from "@/lib/viewerKey";

export async function startPlayable(game: string) {
  await ensureViewerKey();
  await savePlay(game, { plays: 1 });
}

export async function savePlayable(game: string, score: number) {
  if (Number.isSafeInteger(score) && score > 0) await savePlay(game, { best: score });
}

export async function deletePlayable(game: string) {
  await forgetBest(game);
}
