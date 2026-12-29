export const WORKS = {
  video: "YouTube video",
  external: "Video not on YouTube",
  audio: "Song or audio recording",
  image: "Image or artwork",
  software: "Software or game",
  other: "Other",
} as const;

export type Work = { type: keyof typeof WORKS; title: string; link: string; from: number | null; to: number | null };
export type Address = { name: string; email: string; phone: string; country: string; street: string; city: string; state: string; zip: string };
export type Contact = Address & { owner: string };
export type Counter = Address & { reason: string; at: number; due: number };
export type Reported = { id: string; title: string; thumbnail: string; duration: number; channel: string; work: Work; originalId: string | null };
export type RemovalForm = { videos: Pick<Reported, "id" | "work" | "originalId">[]; contact: Contact; timing: "now" | "notice"; prevent: boolean; agreed: boolean; signature: string };
export type ClaimState = "scheduled" | "removed" | "blocked" | null;
export type RequestStatus = "scheduled" | "removed" | "countered" | "retracted" | "reinstated";

export const MATCH_LIMIT = 50;
export const NO_ADDRESS: Address = { name: "", email: "", phone: "", country: "US", street: "", city: "", state: "", zip: "" };

export const isFullName = (name: string) => /\S\s+\S/.test(name.trim());
export const isEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const addressDone = (a: Address) => isFullName(a.name) && isEmail(a.email) && Boolean(a.phone.trim() && a.country && a.street.trim() && a.city.trim());

export const GOOD_FAITH = "I have a good faith belief that the use of the material in the manner complained of is not authorized by the copyright owner, its agent, or the law.";
export const ACCURATE = "The information in this notification is accurate, and under penalty of perjury, I am the owner, or an agent authorized to act on behalf of the owner, of an exclusive right that is allegedly infringed.";
export const MISUSE = "I understand that abuse of this tool will result in termination of my YouTube channel.";
export const JURISDICTION =
  "I consent to the jurisdiction of the Federal District Court for the district in which my address is located, or if my address is outside of the United States, the judicial district in which YouTube is located, and will accept service of process from the claimant.";
export const MISTAKE = "I swear, under penalty of perjury, that I have a good faith belief the material was removed or disabled as a result of a mistake or misidentification of the material to be removed or disabled.";

export const NEWS: Record<string, (who: string, title: string) => string> = {
  copyright_notice: (who, title) => `${who} asked to remove your video "${title}" for copyright. It will be removed in 7 days unless you delete it first.`,
  copyright_removed: (who, title) => `Your video "${title}" was removed because of a copyright removal request from ${who}.`,
  copyright_restored: (who, title) => `The copyright claim from ${who} on your video "${title}" was cleared.`,
  copyright_blocked: (_, title) => `Your video "${title}" was blocked because it's a copy of a video that was removed for copyright.`,
  copyright_message: (who, title) => `${who} sent you a message about your video "${title}".`,
  copyright_match: (who, title) => `We found a video on ${who} that matches yours: ${title}`,
  copyright_counter: (who, title) => `${who} submitted a counter notification for "${title}".`,
};

export const newsLink = (type: string, videoId: string) =>
  type === "copyright_match" ? "/studio/copyright" : type === "copyright_counter" ? "/studio/copyright?list=requests" : `/studio/video/${videoId}/copyright`;

export const letter = (from: string, title: string, original: string) => `Hello,

I'm contacting you about your video "${title}". It uses content from "${original}", which belongs to ${from}. I didn't give permission for this.

Please remove the video within the next 7 days. If it's still up after that, I may ask YouTube to remove it, and your channel could get a copyright strike.

Thank you,
${from}`;
