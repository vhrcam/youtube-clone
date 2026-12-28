export type Cue = { start: number; end: number; text: string };

// .srt and .vtt write "0:01,000 --> 0:04,000", .sbv writes "0:01.000,0:04.000".
const TIMES = /((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*(?:-->|,)\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/;
const ENTITIES = [["&", "&amp;"], ["<", "&lt;"], [">", "&gt;"], ["\u00a0", "&nbsp;"]];

const seconds = (t: string) =>
  t
    .replace(",", ".")
    .split(":")
    .reduce((total, n) => total * 60 + Number(n), 0);

function stamp(s: number) {
  const ms = Math.round(s * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
}

export function parseCues(file: string): Cue[] {
  return file
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .flatMap((block) => {
      const lines = block.split("\n");
      const at = lines.findIndex((l) => TIMES.test(l));
      if (at < 0) return [];
      const [, start, end] = lines[at].match(TIMES)!;
      const raw = lines.slice(at + 1).join("\n").replace(/<[^>]*>|\{\\[^}]*\}/g, "").trim();
      const text = ENTITIES.reduceRight((t, [char, name]) => t.replaceAll(name, char), raw);
      return text ? [{ start: seconds(start), end: seconds(end), text }] : [];
    });
}

export const writeCues = (cues: Cue[]) =>
  `WEBVTT\n\n${cues.map((c) => `${stamp(c.start)} --> ${stamp(c.end)}\n${ENTITIES.reduce((t, [char, name]) => t.replaceAll(char, name), c.text)}`).join("\n\n")}\n`;

const words = (text: string) => [...text.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ word: m[0].toLowerCase(), at: m.index }));

function phrases(list: { word: string }[]) {
  const found = new Map<string, number>();
  for (let i = 0; i + 2 < list.length; i++) {
    const phrase = `${list[i].word} ${list[i + 1].word} ${list[i + 2].word}`;
    found.set(phrase, found.has(phrase) ? -1 : i);
  }
  return found;
}

// For text without times. Phrases that also appear in the heard captions take their times from there, the text between them is spread by length.
export function timeText(text: string, heard: Cue[], duration: number): Cue[] {
  const lines = text.split(/\r?\n/).flatMap((l) => l.match(/\S(?:.{0,78}\S)?(?=\s|$)|\S{80}/g) ?? []);
  const all = lines.join(" ");
  const typed = words(all);
  const spoken = heard.flatMap((c) => words(c.text).map((w) => ({ word: w.word, at: c.start + ((c.end - c.start) * w.at) / c.text.length })));
  const places = phrases(spoken);
  const pairs = [...phrases(typed)].flatMap(([phrase, i]) => {
    const j = places.get(phrase) ?? -1;
    return i < 0 || j < 0 ? [] : [{ at: typed[i].at, time: spoken[j].at }];
  });
  const tails: number[] = [];
  const previous = pairs.map(({ time }, i) => {
    let n = tails.length;
    while (n && pairs[tails[n - 1]].time >= time) n--;
    tails[n] = i;
    return n ? tails[n - 1] : -1;
  });
  const points = [{ at: all.length, time: heard.at(-1)?.end ?? duration }];
  for (let i = tails.at(-1) ?? -1; i >= 0; i = previous[i]) points.unshift(pairs[i]);
  if (points[0].at) points.unshift({ at: 0, time: heard[0]?.start ?? 0 });
  let next = 1;
  const timeAt = (at: number) => {
    while (next < points.length - 1 && points[next].at < at) next++;
    const [a, b] = [points[next - 1], points[next]];
    return a.time + ((b.time - a.time) * (at - a.at)) / (b.at - a.at);
  };
  let from = 0;
  return lines.map((line) => {
    const start = timeAt(from);
    const end = timeAt(from + line.length);
    from += line.length + 1;
    return { start, end, text: line };
  });
}
