import "server-only";
import { videoAds } from "./adBreaks";
import { videoElements } from "./endscreens";
import { videoEarns } from "./partnerTypes";
import { videoQuizzes } from "./quizzes";
import { videoFiles } from "./videos";

export type EditorVideo = ReturnType<typeof editorVideo>;
export type EditorData = Awaited<ReturnType<typeof editorData>>;

export function editorVideo(r: Record<string, unknown>) {
  const { hls, storyboard, version } = videoFiles(r);
  return {
    id: r.id as string,
    duration: Number(r.duration),
    ratio: Number(r.width) / Number(r.height) || 16 / 9,
    short: Boolean(r.is_short),
    hls,
    storyboard,
    wave: `/api/studio/wave?id=${r.id}${version.replace("?", "&")}`,
  };
}

export async function editorData(r: Record<string, unknown>) {
  const [elements, quizzes] = await Promise.all([videoElements(r.id as string), videoQuizzes(r.id as string)]);
  return { video: editorVideo(r), ...elements, quizzes, ads: videoEarns(r) ? videoAds(r) : null };
}
