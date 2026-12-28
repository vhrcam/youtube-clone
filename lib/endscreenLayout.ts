export type ElementKind = "video" | "playlist" | "subscribe" | "channel";
export type VideoPick = "recent" | "best" | "specific";
export type EndScreenElement = { id: string; kind: ElementKind; pick?: VideoPick; target?: string; message?: string; left: number; top: number; width?: number; start: number; end?: number };
export type Target = { title: string; image: string | null; note: string };

export type CardKind = "video" | "playlist" | "channel";
export type InfoCard = { id: string; kind: CardKind; target: string; message?: string; teaser?: string; at: number };

export const MAX_ELEMENTS = 4;
export const MAX_CARDS = 5;
export const END_MIN = 5;
export const END_MAX = 20;
export const MIN_DURATION = 25;
export const TEXT_MAX = 30;

export const AREA = { left: 0.022, right: 0.978, top: 0.125, bottom: 0.854 };

const WIDE = { min: 0.2, normal: 0.3229, max: 0.42, ratio: 1 };
const ROUND = { min: 0.1, normal: 0.1545, max: 0.22, ratio: 16 / 9 };
export const elementShape = (kind: ElementKind) => (kind === "video" || kind === "playlist" ? WIDE : ROUND);
export function elementSize(kind: ElementKind, width?: number) {
  const { normal, ratio } = elementShape(kind);
  return { width: width ?? normal, height: (width ?? normal) * ratio };
}

export const ELEMENT_LABEL: Record<ElementKind, string> = { video: "Video", playlist: "Playlist", subscribe: "Subscribe", channel: "Channel" };
export const PICK_LABEL: Record<VideoPick, string> = { recent: "Most recent upload", best: "Best for viewer", specific: "Choose specific video" };

export function elementName({ kind, pick, target }: Pick<EndScreenElement, "kind" | "pick" | "target">, targets: Record<string, Target>) {
  const detail = kind === "video" && pick !== "specific" ? PICK_LABEL[pick ?? "best"] : targets[target ?? ""]?.title;
  return kind === "subscribe" ? ELEMENT_LABEL.subscribe : `${ELEMENT_LABEL[kind]}: ${detail ?? "Unavailable"}`;
}

type Slot = { kind: ElementKind; left: number; top: number };

export const TEMPLATES: { name: string; slots: Slot[] }[] = [
  { name: "1 video, 1 subscribe", slots: [{ kind: "video", left: 0.172, top: 0.33 }, { kind: "subscribe", left: 0.672, top: 0.354 }] },
  { name: "2 videos, 1 subscribe", slots: [{ kind: "video", left: 0.04, top: 0.33 }, { kind: "subscribe", left: 0.423, top: 0.354 }, { kind: "video", left: 0.637, top: 0.33 }] },
  { name: "1 video", slots: [{ kind: "video", left: 0.339, top: 0.33 }] },
  { name: "1 video, 1 playlist", slots: [{ kind: "video", left: 0.04, top: 0.33 }, { kind: "playlist", left: 0.637, top: 0.33 }] },
  { name: "2 videos", slots: [{ kind: "video", left: 0.04, top: 0.33 }, { kind: "video", left: 0.637, top: 0.33 }] },
  { name: "1 video, 1 playlist, 1 subscribe", slots: [{ kind: "video", left: 0.04, top: 0.147 }, { kind: "playlist", left: 0.04, top: 0.51 }, { kind: "subscribe", left: 0.79, top: 0.354 }] },
];

export const endScreenStart = (duration: number) => Math.ceil(Math.max(0, duration - END_MAX) * 10) / 10;
