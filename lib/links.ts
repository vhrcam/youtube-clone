export const videoIdFrom = (text: string) =>
  text.trim().match(/^[\w-]{11}$/)?.[0] ?? text.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|embed|live|v)\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;

// A typed web address, with https:// added when it's missing, or null when it isn't one.
export function webAddress(text: string) {
  const url = URL.parse(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  return url?.hostname.includes(".") && !url.username ? url.href : null;
}

export const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
