export type Cue = { start: number; end: number; text: string };

const TIME = /(?:(\d+):)?(\d{2}):(\d{2})\.(\d{3})/;

const seconds = (m: RegExpMatchArray) => Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;

export function parseVtt(text: string) {
  const cues: Cue[] = [];
  for (const block of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => l.includes("-->"));
    if (at < 0) continue;
    const [from, to] = lines[at].split("-->");
    const start = from.match(TIME);
    const end = to.match(TIME);
    const body = lines
      .slice(at + 1)
      .join("\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ")
      .trim();
    if (start && end && body) cues.push({ start: seconds(start), end: seconds(end), text: body });
  }
  return cues;
}
