export const MAX_QUIZZES = 10;
export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 4;
export const QUESTION_MAX = 200;
export const ANSWER_MAX = 80;
export const EXPLANATION_MAX = 500;

export type Quiz = { id: string; at: number; question: string; answers: string[]; correct: number; explanation: string };
export type SavedQuiz = Quiz & { votes: number[] };
export type QuizResult = { choice: number; correct: number; explanation: string; votes: number[] };
export type ShownQuiz = { id: string; at: number; question: string; answers: string[]; result: QuizResult | null };

export const complete = (q: Quiz) => Boolean(q.question.trim()) && q.answers.every((a) => a.trim());
