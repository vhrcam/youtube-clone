import type { CSSProperties } from "react";

export type CaptionStyle = {
  fontFamily: number;
  color: string;
  fontSizeIncrement: number;
  background: string;
  backgroundOpacity: number;
  windowColor: string;
  windowOpacity: number;
  charEdgeStyle: number;
  textOpacity: number;
};

export const DEFAULT_STYLE: CaptionStyle = {
  fontFamily: 4,
  color: "#fff",
  fontSizeIncrement: 0,
  background: "#080808",
  backgroundOpacity: 0.75,
  windowColor: "#080808",
  windowOpacity: 0,
  charEdgeStyle: 0,
  textOpacity: 1,
};

type Option = { value: string | number; text: string };
export type CaptionOption = { key: keyof CaptionStyle; title: string; options: Option[] };

const list = (...options: [value: string | number, text: string][]) => options.map(([value, text]) => ({ value, text }));
const percents = (...values: number[]) => values.map((value) => ({ value, text: `${value * 100}%` }));
const COLORS = list(["#fff", "White"], ["#ff0", "Yellow"], ["#0f0", "Green"], ["#0ff", "Cyan"], ["#00f", "Blue"], ["#f0f", "Magenta"], ["#f00", "Red"], ["#080808", "Black"]);

export const CAPTION_OPTIONS: CaptionOption[] = [
  {
    key: "fontFamily",
    title: "Font family",
    options: list([1, "Monospaced Serif"], [2, "Proportional Serif"], [3, "Monospaced Sans-Serif"], [4, "Proportional Sans-Serif"], [5, "Casual"], [6, "Cursive"], [7, "Small Capitals"]),
  },
  { key: "color", title: "Font color", options: COLORS },
  { key: "fontSizeIncrement", title: "Font size", options: list([-2, "50%"], [-1, "75%"], [0, "100%"], [1, "150%"], [2, "200%"], [3, "300%"], [4, "400%"]) },
  { key: "background", title: "Background color", options: COLORS },
  { key: "backgroundOpacity", title: "Background opacity", options: percents(0, 0.25, 0.5, 0.75, 1) },
  { key: "windowColor", title: "Window color", options: COLORS },
  { key: "windowOpacity", title: "Window opacity", options: percents(0, 0.25, 0.5, 0.75, 1) },
  { key: "charEdgeStyle", title: "Character edge style", options: list([0, "None"], [4, "Drop Shadow"], [1, "Raised"], [2, "Depressed"], [3, "Outline"]) },
  { key: "textOpacity", title: "Font opacity", options: percents(0.25, 0.5, 0.75, 1) },
];

export function stepOption(style: CaptionStyle, key: keyof CaptionStyle, dir: 1 | -1, wrap: boolean) {
  const { options } = CAPTION_OPTIONS.find((o) => o.key === key)!;
  const next = options.findIndex((o) => o.value === style[key]) + dir;
  return options[wrap ? (next + options.length) % options.length : next]?.value;
}

const FAMILIES: Record<number, string> = {
  1: '"Courier New", Courier, "Nimbus Mono L", "Cutive Mono", monospace',
  2: '"Times New Roman", Times, Georgia, Cambria, "PT Serif Caption", serif',
  3: '"Deja Vu Sans Mono", "Lucida Console", Monaco, Consolas, "PT Mono", monospace',
  5: '"Comic Sans MS", Impact, Handlee, fantasy',
  6: '"Monotype Corsiva", "URW Chancery L", "Apple Chancery", "Dancing Script", cursive',
  7: 'Arial, Helvetica, Verdana, "Marcellus SC", sans-serif',
};

const fade = (color: string, opacity: number) => `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)`;

function edges(style: CaptionStyle, base: number) {
  const unit = base / 32;
  const [one, two, three, five] = [1, 2, 3, 5].map((n) => Math.max(n * unit, 1));
  const dark = fade("#222", style.textOpacity);
  const shadows: string[] = [];
  if (style.charEdgeStyle === 4) for (let blur = three; blur <= five; blur += unit) shadows.push(`${two}px ${two}px ${blur}px ${dark}`);
  if (style.charEdgeStyle === 1) for (let d = one; d <= three; d += devicePixelRatio >= 2 ? 0.5 : 1) shadows.push(`${d}px ${d}px ${dark}`);
  if (style.charEdgeStyle === 2) shadows.push(`${one}px ${one}px ${fade("#ccc", style.textOpacity)}`, `-${one}px -${one}px ${dark}`);
  if (style.charEdgeStyle === 3) shadows.push(...Array<string>(5).fill(`0 0 ${two}px ${dark}`));
  return shadows.join(", ");
}

export function captionBase(width: number, height: number, aspect: number) {
  const shown = Math.min(height, width / aspect);
  return aspect > 1 ? (shown / 360) * 16 : (width / (height > width * 1.3 ? 480 : 640)) * 16;
}

export function captionCss(style: CaptionStyle, base: number): { window: CSSProperties; text: CSSProperties } {
  return {
    window: { background: fade(style.windowColor, style.windowOpacity) },
    text: {
      background: fade(style.background, style.backgroundOpacity),
      color: fade(style.color, style.textOpacity),
      fontSize: base * (1 + 0.25 * style.fontSizeIncrement),
      fontFamily: FAMILIES[style.fontFamily],
      fontVariant: style.fontFamily === 7 ? "small-caps" : undefined,
      textShadow: edges(style, base) || undefined,
    },
  };
}
