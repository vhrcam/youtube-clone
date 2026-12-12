import { randomBytes } from "node:crypto";

const random = (bytes: number) => randomBytes(bytes).toString("base64url");

export const videoId = () => random(8);
export const channelId = () => `UC${random(16)}`;
export const playlistId = () => `PL${random(24)}`;
export const newId = () => random(18);
