const fire = (name: string, detail: object) => window.dispatchEvent(new CustomEvent(name, { detail }));

export const openSave = (videoId: string) => fire("yt:save", { videoId });
export const openShare = (videoId: string, start?: number) => fire("yt:share", { videoId, start });
export const saveToWatchLater = (videoId: string) => fire("yt:watch-later", { videoId });
export const addToQueue = (videoId: string) => fire("yt:queue", { videoId });
export const announceSaved = (videoId: string, saved: boolean) => fire("yt:saved", { videoId, saved });
