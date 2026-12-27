import { SHARE_ICONS } from "./shareIcons";

export type Share = { url: string; title: string; description: string; image: string };

const link = (page: string, params: Record<string, string>) => `${page}?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;

export const SHARE_TARGETS = [
  { name: "WhatsApp", href: (s: Share) => link("https://wa.me/", { text: s.url }) },
  { name: "Facebook", href: (s: Share) => link("https://www.facebook.com/sharer/sharer.php", { u: s.url }) },
  { name: "X", href: (s: Share) => link("https://twitter.com/intent/tweet", { url: s.url, text: s.title }) },
  { name: "Messages", href: (s: Share) => link("https://messages.google.com/web/share", { text: s.url }) },
  { name: "Email", href: (s: Share) => link("mailto:", { body: s.url }) },
  { name: "Reddit", href: (s: Share) => link("https://www.reddit.com/submit", { url: s.url, title: s.title }) },
  { name: "Pinterest", href: (s: Share) => link("https://pinterest.com/pin/create/button/", { url: s.url, description: s.title, is_video: "true", media: s.image }) },
  { name: "LinkedIn", href: (s: Share) => link("https://www.linkedin.com/shareArticle", { url: s.url, title: s.title, summary: s.description }) },
].map((target) => ({ ...target, icon: SHARE_ICONS[target.name] }));

export function openShareLink(href: string) {
  if (href.startsWith("mailto:")) window.location.assign(href);
  else window.open(href, "_blank", "popup,noopener,noreferrer,width=600,height=600");
}
