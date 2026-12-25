import "server-only";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import type { InStatement } from "@libsql/client";
import { batch, run } from "./db";
import { newId } from "./ids";
import { videoDir } from "./media";
import { ANSWER_MAX, EXPLANATION_MAX, MAX_ANSWERS, MAX_QUIZZES, MIN_ANSWERS, QUESTION_MAX, type Quiz, type QuizResult, type SavedQuiz, type ShownQuiz } from "./quizTypes";
import { FFMPEG } from "./transcode";

const exec = promisify(execFile);
const LAST = 1;

type Row = Record<string, unknown>;

const VOTES = `(select json_group_object(x.choice, x.n) from (select choice, count(*) n from video_quiz_answers where quiz_id = q.id group by choice) x) votes`;

function toSaved(r: Row): SavedQuiz {
  const answers = JSON.parse(r.answers as string) as string[];
  const votes = JSON.parse(r.votes as string) as Record<string, number>;
  return {
    id: r.id as string,
    at: Number(r.at),
    question: r.question as string,
    answers,
    correct: Number(r.correct),
    explanation: r.explanation as string,
    votes: answers.map((_, i) => votes[i] ?? 0),
  };
}

const toResult = ({ correct, explanation, votes }: SavedQuiz, choice: number): QuizResult => ({ choice, correct, explanation, votes });

export async function videoQuizzes(videoId: string): Promise<SavedQuiz[]> {
  const { rows } = await run(`select q.*, ${VOTES} from video_quizzes q where q.video_id = ? order by q.at, q.created_at`, [videoId]);
  return rows.map(toSaved);
}

export async function quizzesFor(videoId: string, viewerId: string | null): Promise<ShownQuiz[]> {
  const [quizzes, mine] = await Promise.all([
    videoQuizzes(videoId),
    viewerId ? run("select a.quiz_id, a.choice from video_quiz_answers a join video_quizzes q on q.id = a.quiz_id where q.video_id = ? and a.user_id = ?", [videoId, viewerId]) : null,
  ]);
  const choices = new Map(mine?.rows.map((r) => [r.quiz_id as string, Number(r.choice)]));
  return quizzes.map((q) => {
    const choice = choices.get(q.id);
    return { id: q.id, at: q.at, question: q.question, answers: q.answers, result: choice == null ? null : toResult(q, choice) };
  });
}

function clean(raw: Quiz, duration: number): Quiz | { error: string } {
  const question = String(raw.question ?? "").trim();
  const answers = Array.isArray(raw.answers) ? raw.answers.map((a) => String(a ?? "").trim()) : [];
  const explanation = String(raw.explanation ?? "").trim();
  if (!question || answers.length < MIN_ANSWERS || answers.some((a) => !a)) return { error: "Fill in the question and every answer" };
  if (answers.length > MAX_ANSWERS || !Number.isInteger(raw.correct) || !(raw.correct in answers)) return { error: "Something went wrong" };
  if (question.length > QUESTION_MAX || answers.some((a) => a.length > ANSWER_MAX) || explanation.length > EXPLANATION_MAX) return { error: "Your quiz is too long" };
  if (!Number.isFinite(raw.at)) return { error: "Something went wrong" };
  return { id: newId(), at: Math.min(Math.max(0, duration - LAST), Math.max(0, raw.at)), question, answers, correct: raw.correct, explanation };
}

export async function storeQuizzes(videoId: string, duration: number, added: Quiz[], removed: string[]) {
  if (!Array.isArray(added) || !Array.isArray(removed)) return { error: "Something went wrong" };
  const now = Date.now();
  const quizzes = added.map((q) => clean(q, duration));
  const bad = quizzes.find((q) => "error" in q);
  if (bad) return bad as { error: string };
  const left = (await videoQuizzes(videoId)).filter((q) => !removed.includes(q.id)).length;
  if (left + added.length > MAX_QUIZZES) return { error: `You can add up to ${MAX_QUIZZES} quizzes` };
  const statements: InStatement[] = [
    ...removed.map((id) => ({ sql: "delete from video_quizzes where id = ? and video_id = ?", args: [String(id), videoId] })),
    ...(quizzes as Quiz[]).map((q) => ({
      sql: "insert into video_quizzes (id, video_id, at, question, answers, correct, explanation, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)",
      args: [q.id, videoId, q.at, q.question, JSON.stringify(q.answers), q.correct, q.explanation, now],
    })),
  ];
  if (statements.length) await batch(statements);
  return { ok: true as const };
}

export async function quizVideo(quizId: string) {
  const { rows } = await run("select video_id from video_quizzes where id = ?", [quizId]);
  return (rows[0]?.video_id as string | undefined) ?? null;
}

export async function recordAnswer(quizId: string, videoId: string, choice: number, userId: string | null): Promise<QuizResult | null> {
  const find = async () => (await videoQuizzes(videoId)).find((q) => q.id === quizId);
  const quiz = await find();
  if (!quiz || !Number.isInteger(choice) || !(choice in quiz.answers)) return null;
  if (!userId) return toResult({ ...quiz, votes: quiz.votes.map((n, i) => n + (i === choice ? 1 : 0)) }, choice);
  await run("insert or ignore into video_quiz_answers (quiz_id, user_id, choice, created_at) values (?, ?, ?, ?)", [quizId, userId, choice, Date.now()]);
  const { rows } = await run("select choice from video_quiz_answers where quiz_id = ? and user_id = ?", [quizId, userId]);
  const saved = await find();
  return saved && rows[0] ? toResult(saved, Number(rows[0].choice)) : null;
}

export async function waveform(videoId: string) {
  const args = ["-v", "quiet", "-i", path.join(videoDir(videoId), "hls", "master.m3u8"), "-filter_complex", "[0:a:0]aformat=channel_layouts=mono,showwavespic=s=2400x64:scale=sqrt:colors=0x9e9e9e", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"];
  const { stdout } = await exec(FFMPEG, args, { encoding: "buffer", maxBuffer: 4 * 1024 * 1024 }).catch(() => ({ stdout: null }));
  return stdout?.length ? `data:image/png;base64,${stdout.toString("base64")}` : null;
}
