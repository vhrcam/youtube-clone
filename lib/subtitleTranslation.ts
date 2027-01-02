import type { Cue } from "./cues";
import { LANGUAGES } from "./languages";

// Chrome's built-in translator, which runs on the device. Other browsers don't have one.
type Pair = { sourceLanguage: string; targetLanguage: string };
type Engine = { availability: (pair: Pair) => Promise<string>; create: (pair: Pair) => Promise<{ translate: (text: string) => Promise<string>; destroy: () => void }> };

const engine = () => (globalThis as { Translator?: Engine }).Translator;
const pair = (from: string, to: string) => ({ sourceLanguage: from.replace(/^a\./, ""), targetLanguage: to });

export async function canTranslate(from: string, to: string) {
  const found = await engine()
    ?.availability(pair(from, to))
    .catch(() => "unavailable");
  return Boolean(found && found !== "unavailable");
}

export async function targetsFrom(from: string) {
  const offered = LANGUAGES.filter(([code]) => (code.includes("-") ? /^zh-Han[st]$/.test(code) : code !== "zh"));
  const can = await Promise.all(offered.map(([code]) => canTranslate(from, code)));
  return offered.filter((_, i) => can[i]);
}

const SPEAKER = /^[-–—]/m;
const LAST = /[.?!…。？！♪\])]["'”’]*$/;

function sentences(cues: Cue[]) {
  const groups: Cue[][] = [];
  let open: Cue[] = [];
  cues.forEach((cue, i) => {
    open.push(cue);
    const next = cues[i + 1];
    if (next && open.length < 6 && !LAST.test(cue.text) && next.start - cue.end < 1.5 && !SPEAKER.test(cue.text) && !SPEAKER.test(next.text)) return;
    groups.push(open);
    open = [];
  });
  return groups;
}

// Divides text at word boundaries into parts as long as the weights ask for.
function divide(text: string, weights: number[], lang: string) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  const spaced = !/^(ja|zh|th)/.test(lang);
  const parts = weights.map(() => "");
  let [at, due] = [0, weights[0] / total];
  for (const { segment, index, isWordLike } of new Intl.Segmenter(lang, { granularity: "word" }).segment(text)) {
    const breaks = spaced ? /\s/.test(text[index - 1] ?? "") : isWordLike;
    while (breaks && at < parts.length - 1 && (index + segment.length / 2) / text.length > due) due += weights[++at] / total;
    parts[at] += segment;
  }
  return parts.map((part) => part.trim());
}

// Cues often stop in the middle of a sentence, so whole sentences are translated and then shared out over their cues again.
export async function translateCues(cues: Cue[], from: string, to: string, { at = 0, signal, onPart }: { at?: number; signal?: AbortSignal; onPart?: (cues: Cue[], done: number) => void } = {}) {
  const translator = await engine()!.create(pair(from, to));
  const groups = sentences(cues);
  const first = Math.max(0, groups.findIndex((g) => g.at(-1)!.end > at));
  const texts = new Map<Cue, string>();
  const list = () => cues.map((c) => ({ ...c, text: texts.get(c) ?? c.text })).filter((c) => c.text);
  let shown = 0;
  for (const group of [...groups.slice(first), ...groups.slice(0, first)]) {
    if (signal?.aborted) break;
    if (SPEAKER.test(group[0].text)) {
      const lines = await Promise.all(group[0].text.split("\n").map((line) => translator.translate(line)));
      texts.set(group[0], lines.join("\n"));
    } else {
      const text = await translator.translate(group.map((c) => c.text.replace(/\s+/g, " ")).join(" "));
      divide(text, group.map((c) => c.text.length), to).forEach((part, i) => texts.set(group[i], part));
    }
    if (signal?.aborted || Date.now() - shown < 300) continue;
    shown = Date.now();
    onPart?.(list(), texts.size / cues.length);
  }
  translator.destroy();
  return list();
}
