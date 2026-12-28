import { toast } from "@/components/Toast";

const fire = (name: string, detail: object) => window.dispatchEvent(new CustomEvent(name, { detail }));

export const kidsOff = () => toast("This action is turned off for content made for kids", { action: { label: "Learn more", onClick: () => window.open("https://support.google.com/youtube/answer/9632097", "_blank", "noreferrer") } });
export const openSave = (videoId: string, kids = false) => (kids ? kidsOff() : fire("yt:save", { videoId }));
export const openShare = (videoId: string, start?: number) => fire("yt:share", { videoId, start });
export const shareShort = (videoId: string) => fire("yt:share", { videoId, short: true });
export const sharePlaylist = (id: string, title: string, thumbnail: string | null, invite?: () => void) => fire("yt:share", { playlist: { id, title, thumbnail, invite } });
export const shareClip = (videoId: string, clip: { id: string; title: string }) => fire("yt:share", { videoId, clip });
export const sharePlayable = ({ id, title }: { id: string; title: string }) => fire("yt:share", { playable: { id, title } });
export const openProducts = (videoId: string) => fire("yt:products", { videoId });
export const openClip = (videoId: string) => fire("yt:clip", { videoId });
export const saveToWatchLater = (videoId: string) => fire("yt:watch-later", { videoId });
export const addToQueue = (videoId: string) => fire("yt:queue", { videoId });
export const announceReaction = (videoId: string, value: -1 | 0 | 1) => fire("yt:reacted", { videoId, value });
export const announceSaved = (videoId: string, saved: boolean) => fire("yt:saved", { videoId, saved });
export const openCards = () => window.dispatchEvent(new Event("yt:cards"));
