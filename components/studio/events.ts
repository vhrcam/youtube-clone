export const openUpload = (draft?: string) => window.dispatchEvent(new CustomEvent("studio:upload", { detail: draft }));
