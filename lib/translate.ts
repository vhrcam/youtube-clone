import { BRAND } from "./brand";
import { LANGUAGES } from "./languages";
import { REGION_CODES } from "./regions";

const SIZES = { K: 1e3, M: 1e6, B: 1e9 };
const UNITS = { s: "second", m: "minute", h: "hour", d: "day", w: "week", mo: "month", y: "year" } as const;
const MONTHS = "January February March April May June July August September October November December".split(" ");
const DAYS = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");

const NUMBER = /^(\d[\d,]*(?:\.\d+)?)([KMB]?)$/;
const VARIABLE = new RegExp(
  [
    String.raw`\b\d+ (?:${Object.values(UNITS).join("|")})s? ago\b`,
    String.raw`\b\d+(?:s|m|h|d|w|mo|y) ago\b`,
    String.raw`\b(?:${MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join("|")}) \d{1,2}(?:, \d{4})?\b`,
    String.raw`\b\d{1,2}:\d{2} [AP]M\b`,
    String.raw`(?<![\w.,:])\d[\d,]*(?:\.\d+)?[KMB]?(?![\w:]|[.,]\d)`,
  ].join("|"),
  "g",
);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function translator(lang: string, words: Record<string, string>) {
  const known = new Map<string, string>();
  const names = (type: "language" | "region", list: (readonly [string, string])[]) => {
    const local = new Intl.DisplayNames(lang, { type, languageDisplay: "standard", fallback: "none" });
    for (const [code, name] of list) known.set(name, local.of(code) ?? name);
  };
  const english = new Intl.DisplayNames("en", { type: "region" });
  names("language", LANGUAGES as [string, string][]);
  names(
    "region",
    REGION_CODES.map((c) => [c, english.of(c) ?? c]),
  );
  const part = (options: Intl.DateTimeFormatOptions, date: Date) => date.toLocaleDateString(lang, { timeZone: "UTC", ...options });
  DAYS.forEach((d, i) => known.set(d, part({ weekday: "long" }, new Date(Date.UTC(2023, 0, 1 + i)))));
  MONTHS.forEach((m, i) => known.set(m, part({ month: "long" }, new Date(Date.UTC(2023, i, 1)))));
  for (const [key, value] of Object.entries(words)) known.set(key, value);

  const ago = { long: new Intl.RelativeTimeFormat(lang), short: new Intl.RelativeTimeFormat(lang, { style: "short" }) };
  const compact = new Intl.NumberFormat(lang, { notation: "compact", maximumSignificantDigits: 3 });

  const format = (value: string) => {
    const number = value.match(NUMBER);
    if (number) {
      const n = Number(number[1].replaceAll(",", ""));
      if (number[2]) return compact.format(n * SIZES[number[2] as keyof typeof SIZES]);
      return /[.,]/.test(value) ? n.toLocaleString(lang, { minimumFractionDigits: number[1].split(".")[1]?.length ?? 0 }) : value;
    }
    const past = value.match(/^(\d+) ?([a-z]+) ago$/);
    if (past) {
      const long = Object.values(UNITS).find((u) => past[2].startsWith(u));
      return long ? ago.long.format(-past[1], long) : ago.short.format(-past[1], UNITS[past[2] as keyof typeof UNITS]);
    }
    const clock = value.match(/^(\d+):(\d+) ([AP])M$/);
    if (clock) return new Date(Date.UTC(2023, 0, 1, (Number(clock[1]) % 12) + (clock[3] === "P" ? 12 : 0), Number(clock[2]))).toLocaleTimeString(lang, { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
    const [, month, day, year] = value.match(/^([A-Za-z]+) (\d+)(?:, (\d+))?$/)!;
    const date = new Date(Date.UTC(Number(year ?? 2024), MONTHS.findIndex((m) => m.startsWith(month)), Number(day)));
    return part({ month: month.length > 3 ? "long" : "short", day: "numeric", ...(year && { year: "numeric" }) }, date);
  };

  const fill = (template: string, values: string[]) => {
    let next = 0;
    return template.replace(/\{(\d?)\}/g, (_, i) => values[i ? Number(i) - 1 : next++] ?? "");
  };

  const open = Object.keys(words)
    .filter((k) => k.includes("{text}"))
    .sort((a, b) => b.length - a.length)
    .map((k) => ({ test: new RegExp(`^${escape(k).replaceAll(String.raw`\{text\}`, "([^\\n]+?)").replaceAll(String.raw`\{\}`, `(${VARIABLE.source})`)}$`), to: words[k].replaceAll("{text}", "{}") }));

  const sentence = (text: string): string | null => {
    const exact = known.get(text);
    if (exact != null) return exact;
    const values: string[] = [];
    const shape = text.replace(VARIABLE, (v) => {
      values.push(v);
      return "{}";
    });
    if (values.length) {
      if (shape === "{}") return format(text);
      const large = /[MB]$/.test(values[0]) ? known.get(shape.replace("{}", "{M}")) : undefined;
      const template = large?.replace("{M}", "{}") ?? known.get(shape);
      if (template) return fill(template, values.map(format));
    }
    const label = text.match(/^([^:]+:) ([^:]+)$/);
    const start = label && known.get(label[1]);
    if (start) return `${start} ${sentence(label[2]) ?? label[2]}`;
    const tab = text.match(/^(\(\d+\) )?(.+) - (.+)$/);
    const page = tab?.[3] === BRAND ? known.get(tab[2]) : undefined;
    if (page) return `${tab![1] ?? ""}${page} - ${BRAND}`;
    for (const { test, to } of open) {
      const found = text.match(test);
      if (found) return fill(to, found.slice(1).map((v) => (v.replace(VARIABLE, "") ? v : format(v))));
    }
    return null;
  };

  return (text: string) => {
    const [, before, core, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    if (!core || core.length > 400) return null;
    const whole = sentence(core.replace(/\s+/g, " "));
    if (whole != null) return before + whole + after;
    const pieces = core.split(/( [•·] )/);
    if (pieces.length < 3) return null;
    const swapped = pieces.map((p, i) => (i % 2 ? p : (sentence(p) ?? p))).join("");
    return swapped === core ? null : before + swapped + after;
  };
}
