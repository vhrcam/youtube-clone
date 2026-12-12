export type Chapter = { start: number; title: string };

const STAMP = String.raw`(?:(\d{1,2}):)?(\d{1,2}):(\d{2})`;
const LEADING = new RegExp(String.raw`^[\[(]?${STAMP}[\])]?(?:\s*[-–—:|•]\s*|\s+)(.+)$`);
const TRAILING = new RegExp(String.raw`^(.+?)(?:\s*[-–—:|•]\s*|\s+)[\[(]?${STAMP}[\])]?$`);
const BULLET = /^[-–—•*·>]+\s*/;

const seconds = (h: string | undefined, m: string, s: string) => (Number(h ?? 0) * 60 + Number(m)) * 60 + Number(s);

export function parseChapters(description: string, duration: number): Chapter[] {
  const chapters: Chapter[] = [];
  for (const raw of description.split("\n")) {
    const line = raw.trim().replace(BULLET, "");
    const lead = line.match(LEADING);
    const trail = lead ? null : line.match(TRAILING);
    if (lead) chapters.push({ start: seconds(lead[1], lead[2], lead[3]), title: lead[4].trim() });
    else if (trail) chapters.push({ start: seconds(trail[2], trail[3], trail[4]), title: trail[1].trim() });
  }
  if (chapters.length < 3 || chapters[0].start !== 0) return [];
  for (let i = 0; i < chapters.length; i++) {
    const end = i + 1 < chapters.length ? chapters[i + 1].start : duration;
    if (end - chapters[i].start < 10) return [];
  }
  return chapters;
}

export function chapterAt(chapters: Chapter[], time: number) {
  let index = -1;
  for (let i = 0; i < chapters.length && chapters[i].start <= time; i++) index = i;
  return index;
}
