export type UploadRequest = { draft?: string; playlist?: string };

export const openUpload = (draft?: string, playlist?: string) => window.dispatchEvent(new CustomEvent<UploadRequest>("studio:upload", { detail: { draft, playlist } }));
