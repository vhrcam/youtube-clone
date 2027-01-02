import type { Level } from "@/lib/featureTypes";

export type UploadRequest = { draft?: string; playlist?: string };

export const openUpload = (draft?: string, playlist?: string) => window.dispatchEvent(new CustomEvent<UploadRequest>("studio:upload", { detail: { draft, playlist } }));

export type FeatureSpot = Level | "features";

export const openStudioSettings = (at?: FeatureSpot) => window.dispatchEvent(new CustomEvent("studio:settings", { detail: at }));
