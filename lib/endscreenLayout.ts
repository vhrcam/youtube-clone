export type ElementKind = "video" | "playlist" | "subscribe" | "channel";
export type VideoPick = "recent" | "best" | "specific";
export type EndScreenElement = { id: string; kind: ElementKind; pick?: VideoPick; target?: string; message?: string; left: number; top: number; start: number };

export type CardKind = "video" | "playlist" | "channel";
export type InfoCard = { id: string; kind: CardKind; target: string; message?: string; teaser?: string; at: number };

export const MAX_ELEMENTS = 4;
export const MAX_CARDS = 5;
export const END_MIN = 5;
export const END_MAX = 20;
export const MIN_DURATION = 25;
export const TEXT_MAX = 30;

export const elementSize = (kind: ElementKind) => (kind === "video" || kind === "playlist" ? { width: 0.3125, height: 0.3125 } : { width: 0.125, height: 0.2222 });

export const ELEMENT_LABEL: Record<ElementKind, string> = { video: "Video", playlist: "Playlist", subscribe: "Subscribe", channel: "Channel" };
export const PICK_LABEL: Record<VideoPick, string> = { recent: "Most recent upload", best: "Best for viewer", specific: "Choose specific video" };

type Slot = { kind: ElementKind; left: number; top: number };

export const TEMPLATES: { name: string; slots: Slot[] }[] = [
  { name: "1 video, 1 subscribe", slots: [{ kind: "video", left: 0.172, top: 0.344 }, { kind: "subscribe", left: 0.672, top: 0.389 }] },
  { name: "2 videos, 1 subscribe", slots: [{ kind: "video", left: 0.0625, top: 0.344 }, { kind: "subscribe", left: 0.4375, top: 0.389 }, { kind: "video", left: 0.625, top: 0.344 }] },
  { name: "1 video, 1 playlist, 1 subscribe", slots: [{ kind: "video", left: 0.0625, top: 0.344 }, { kind: "subscribe", left: 0.4375, top: 0.389 }, { kind: "playlist", left: 0.625, top: 0.344 }] },
  { name: "2 videos", slots: [{ kind: "video", left: 0.125, top: 0.344 }, { kind: "video", left: 0.5625, top: 0.344 }] },
  { name: "1 video, 1 playlist", slots: [{ kind: "video", left: 0.125, top: 0.344 }, { kind: "playlist", left: 0.5625, top: 0.344 }] },
  { name: "1 video", slots: [{ kind: "video", left: 0.34375, top: 0.344 }] },
];

export const endScreenStart = (duration: number) => Math.ceil(Math.max(0, duration - END_MAX) * 10) / 10;
export const endScreenLatest = (duration: number) => Math.floor((duration - END_MIN) * 10) / 10;
