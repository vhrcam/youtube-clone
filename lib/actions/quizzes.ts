"use server";

import { DENIED } from "../access";
import { quizVideo, recordAnswer, storeQuizzes, videoQuizzes, waveform } from "../quizzes";
import type { Quiz } from "../quizTypes";
import { viewer } from "../session";
import { studioVideo } from "../studio";
import { getVideo, type Storyboard } from "../videos";

export async function loadQuizzes(videoId: string) {
  return (await studioVideo(videoId, "view")) ? videoQuizzes(videoId) : [];
}

export async function loadTimeline(videoId: string) {
  const video = await studioVideo(videoId, "view");
  if (!video) return { storyboard: null, audio: null };
  const version = video.edited_at == null ? "" : `?v=${Number(video.edited_at).toString(36)}`;
  const sheets = video.storyboard ? (JSON.parse(video.storyboard as string) as Omit<Storyboard, "url">) : null;
  return { storyboard: sheets && { ...sheets, url: `/stream/${videoId}/sb/{n}.jpg${version}` }, audio: await waveform(videoId) };
}

export async function saveQuizzes(videoId: string, added: Quiz[], removed: string[]) {
  const video = await studioVideo(videoId, "edit");
  if (!video) return { error: DENIED };
  if (video.is_short) return { error: "Quizzes aren't available for Shorts" };
  return storeQuizzes(videoId, Number(video.duration), added, removed);
}

export async function answerQuiz(quizId: string, choice: number) {
  const [me, videoId] = await Promise.all([viewer(), quizVideo(quizId)]);
  const video = videoId ? await getVideo(videoId, me?.id ?? null) : null;
  return video && !video.locked ? recordAnswer(quizId, video.id, choice, me?.id ?? null) : null;
}
