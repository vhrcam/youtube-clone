import "server-only";
import { run } from "./db";
import { newId } from "./ids";
import { publish } from "./live";
import { mediaUrl } from "./media";

const LISTED = 200;
const ASK_EVERY = 60_000;

type Author = { id: string; handle: string; name: string; avatar: string | null };
export type LiveQuestion = { id: string; text: string; createdAt: number; answered: boolean; author: Author };
export type LiveQna = { id: string; prompt: string; startedAt: number; question: LiveQuestion | null };
export type QnaReplay = { id: string; prompt: string; from: number; to: number; questions: (LiveQuestion & { from: number; to: number })[] };

const QUESTIONS = "select q.id, q.text, q.created_at, q.selected_at, q.closed_at, c.id channel_id, c.handle, c.name, c.avatar_id from live_questions q join channels c on c.id = q.channel_id";

const toQuestion = (r: Record<string, unknown>): LiveQuestion => ({
  id: r.id as string,
  text: r.text as string,
  createdAt: Number(r.created_at),
  answered: r.closed_at != null,
  author: { id: r.channel_id as string, handle: r.handle as string, name: r.name as string, avatar: mediaUrl(r.avatar_id as string | null) },
});

async function session(videoId: string) {
  const { rows } = await run("select id, prompt, created_at from live_qna where video_id = ? and ended_at is null order by created_at desc limit 1", [videoId]);
  return rows[0] ? { id: rows[0].id as string, prompt: rows[0].prompt as string, startedAt: Number(rows[0].created_at) } : null;
}

export async function currentQna(videoId: string): Promise<LiveQna | null> {
  const open = await session(videoId);
  if (!open) return null;
  const { rows } = await run(`${QUESTIONS} where q.qna_id = ? and q.selected_at is not null and q.closed_at is null limit 1`, [open.id]);
  return { ...open, question: rows[0] ? toQuestion(rows[0]) : null };
}

async function announce(videoId: string) {
  const qna = await currentQna(videoId);
  publish(`live:${videoId}`, "qna", qna);
  return qna;
}

export async function startQna(videoId: string, prompt: string) {
  await endQna(videoId);
  await run("insert into live_qna (id, video_id, prompt, created_at) values (?, ?, ?, ?)", [newId(), videoId, prompt, Date.now()]);
  return announce(videoId);
}

export async function endQna(videoId: string) {
  const now = Date.now();
  const { rows } = await run("update live_qna set ended_at = ? where video_id = ? and ended_at is null returning id", [now, videoId]);
  if (!rows.length) return;
  for (const r of rows) {
    await run("delete from live_questions where qna_id = ? and selected_at is null", [r.id]);
    await run("update live_questions set closed_at = ? where qna_id = ? and closed_at is null", [now, r.id]);
  }
  publish(`live:${videoId}`, "qna", null);
}

export async function askQuestion(videoId: string, author: Author, text: string): Promise<{ question: LiveQuestion } | { error: string }> {
  const open = await session(videoId);
  if (!open) return { error: "This Q&A has ended" };
  const now = Date.now();
  const { rows } = await run("select max(created_at) last from live_questions where qna_id = ? and channel_id = ?", [open.id, author.id]);
  const left = Math.ceil((Number(rows[0]?.last ?? 0) + ASK_EVERY - now) / 1000);
  if (left > 0) return { error: `You can ask another question in ${left} ${left === 1 ? "second" : "seconds"}` };
  const question: LiveQuestion = { id: newId(), text, createdAt: now, answered: false, author };
  await run("insert into live_questions (id, qna_id, channel_id, text, created_at) values (?, ?, ?, ?, ?)", [question.id, open.id, author.id, text, now]);
  publish(`broadcast:${videoId}`, "question", question);
  return { question };
}

export async function questionList(videoId: string) {
  const open = await session(videoId);
  if (!open) return [];
  const { rows } = await run(`${QUESTIONS} where q.qna_id = ? order by q.created_at desc limit ${LISTED}`, [open.id]);
  return rows.reverse().map(toQuestion);
}

export async function closeQuestion(videoId: string) {
  const open = await session(videoId);
  if (open) await run("update live_questions set closed_at = ? where qna_id = ? and selected_at is not null and closed_at is null", [Date.now(), open.id]);
  return announce(videoId);
}

export async function selectQuestion(videoId: string, questionId: string) {
  const open = await session(videoId);
  if (!open) return null;
  const now = Date.now();
  await run("update live_questions set closed_at = ? where qna_id = ? and selected_at is not null and closed_at is null and id != ?", [now, open.id, questionId]);
  await run("update live_questions set selected_at = ?, closed_at = null where id = ? and qna_id = ?", [now, questionId, open.id]);
  return announce(videoId);
}

export async function deleteQuestions(videoId: string, where: { id: string } | { channelId: string }) {
  const [column, value] = "id" in where ? ["id", where.id] : ["channel_id", where.channelId];
  const { rows } = await run(`delete from live_questions where ${column} = ? and qna_id in (select id from live_qna where video_id = ? and ended_at is null) returning id, selected_at`, [value, videoId]);
  if (!rows.length) return;
  publish(`broadcast:${videoId}`, "questionsRemoved", { ids: rows.map((r) => r.id as string) });
  if (rows.some((r) => r.selected_at != null)) await announce(videoId);
}

export async function qnaReplay(videoId: string): Promise<QnaReplay[]> {
  const { rows } = await run(
    `select s.id, s.prompt, (s.created_at - o.at) / 1000.0 start, (coalesce(s.ended_at, o.at + o.duration * 1000) - o.at) / 1000.0 stop, o.at
     from live_qna s join (select id, coalesce(live_started_at, premiere_at) at, duration from videos) o on o.id = s.video_id where s.video_id = ? order by s.created_at`,
    [videoId],
  );
  return Promise.all(
    rows.map(async (s) => {
      const { rows: asked } = await run(`${QUESTIONS} where q.qna_id = ? and q.selected_at is not null order by q.selected_at`, [s.id]);
      const at = (ms: unknown) => (Number(ms) - Number(s.at)) / 1000;
      return {
        id: s.id as string,
        prompt: s.prompt as string,
        from: Math.max(0, Number(s.start)),
        to: Number(s.stop),
        questions: asked.map((q) => ({ ...toQuestion(q), from: Math.max(0, at(q.selected_at)), to: q.closed_at == null ? Number(s.stop) : at(q.closed_at) })),
      };
    }),
  );
}
