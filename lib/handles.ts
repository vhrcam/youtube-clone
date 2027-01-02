const LETTERS = "\\p{L}\\p{M}\\p{N}";

export const MENTION = new RegExp(`(?<![${LETTERS}_/])(@[${LETTERS}_](?:[${LETTERS}_.·-]*[${LETTERS}_])?)`, "gu");
export const TYPED_MENTION = new RegExp(`(?:^|\\s)@([${LETTERS}_.·-]*)$`, "u");

export const handlesIn = (text: string) => [...new Set([...text.matchAll(MENTION)].map((m) => m[1].slice(1).toLowerCase()))].slice(0, 10);

// SQLite only folds A to Z, so other letters are kept in lower case.
export const cleanHandle = (raw: string) =>
  raw
    .trim()
    .replace(/^@/, "")
    .normalize("NFC")
    .replace(/[^\0-\x7f]+/g, (letters) => letters.toLowerCase());

const RESERVED = new Set(["youtube", "studio", "shorts", "watch", "feed", "results", "channel", "playlist", "signin", "signup", "admin", "help"]);
const ALPHABETS = "Latin Cyrillic Greek Armenian Georgian Arabic Hebrew Devanagari Bengali Gujarati Gurmukhi Oriya Tamil Telugu Kannada Malayalam Sinhala Thai Lao Khmer Myanmar Ethiopic".split(" ").map((name) => new RegExp(`\\p{Script=${name}}`, "u"));
const SHORT = /^(?:[\p{Script=Han}\p{Script=Hangul}]|[^\p{L}])*$/u;
const MIDDLE = /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Ethiopic}]/u;
const RIGHT_TO_LEFT = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;

function lengths(handle: string) {
  if (!MIDDLE.test(handle)) return [3, 30];
  return SHORT.test(handle) ? [1, 10] : [2, 20];
}

export function handleProblem(handle: string) {
  const [min, max] = lengths(handle);
  const length = [...handle].length;
  if (length < min || length > max) return `Handle must be between ${min} and ${max} characters`;
  if (!new RegExp(`^[${LETTERS}_.·-]+$`, "u").test(handle)) return "Handles can only contain letters, numbers, underscores (_), hyphens (-), periods (.) and middle dots (·)";
  if (/^[_.·-]|[_.·-]$/.test(handle)) return "Handles can't start or end with an underscore, hyphen, period or middle dot";
  if (ALPHABETS.filter((alphabet) => alphabet.test(handle)).length > 1 || (RIGHT_TO_LEFT.test(handle) && MIDDLE.test(handle))) return "Handles can't mix letters from these alphabets";
  if (RIGHT_TO_LEFT.test(handle) && /\p{N}.*\p{L}/u.test(handle)) return "Numbers can only go at the end of this handle";
  if (/^www\.|\.(com|net|org|edu|gov|io|co|tv|gg|me|ly|app|dev|info|biz|xyz|shop|store|site|online|uk|ca|au|de|fr|jp|us)$/i.test(handle)) return "Handles can't look like a web address";
  if (/^[\d_.·-]+$/.test(handle) && handle.replace(/\D/g, "").length >= 7) return "Handles can't look like a phone number";
  return RESERVED.has(handle.toLowerCase()) ? "This handle isn't available" : null;
}
