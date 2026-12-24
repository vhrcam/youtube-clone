import type { EmbedControl } from "./embed";

const GETTERS = [
  "getPlayerState",
  "getCurrentTime",
  "getDuration",
  "getVideoLoadedFraction",
  "getVideoBytesLoaded",
  "getVideoBytesTotal",
  "getVideoStartBytes",
  "getVolume",
  "isMuted",
  "getPlaybackRate",
  "getAvailablePlaybackRates",
  "getPlaybackQuality",
  "getSphericalProperties",
  "getVideoUrl",
  "getVideoData",
  "getPlaylist",
  "getPlaylistIndex",
  "getPlaylistId",
];

type Message = { event?: unknown; func?: unknown; args?: unknown; id?: unknown };

function parse(data: unknown): Message | null {
  if (typeof data !== "string") return null;
  try {
    const message = JSON.parse(data);
    return message && typeof message === "object" ? message : null;
  } catch {
    return null;
  }
}

export function connectHost(embed: EmbedControl, origin: string, widget: string) {
  if (window.parent === window) return;
  const wanted = new Set<string>();
  let host = origin;
  let id: unknown = widget;
  let open = false;
  let sent: Record<string, string> = {};

  const post = (event: string, info: unknown = null) =>
    window.parent.postMessage(JSON.stringify({ event, info, id, channel: "widget" }), host && host !== "null" ? host : "*");

  const changes = () => {
    const entries = Object.entries(embed.info()).filter(([key, value]) => sent[key] !== JSON.stringify(value));
    for (const [key, value] of entries) sent[key] = JSON.stringify(value);
    return entries.length ? { ...Object.fromEntries(entries), currentTimeLastUpdated_: Date.now() / 1000 } : null;
  };

  const deliver = () => {
    const info = open && changes();
    if (info) post("infoDelivery", info);
  };

  const subscribe = (event: string) => {
    if (wanted.has(event)) return;
    wanted.add(event);
    const { shown } = embed.get();
    if (event === "onReady") post(event);
    else if (event === "onError" && shown && "error" in shown) post(event, shown.error);
    else if (event === "onStateChange" && ![-1, 5].includes(embed.status())) post(event, embed.status());
  };

  const onMessage = (e: MessageEvent) => {
    if (e.source !== window.parent || (origin && e.origin !== origin)) return;
    const message = parse(e.data);
    if (!message) return;
    host = e.origin;
    if (message.event === "listening") {
      if (open && message.id === id) return post("alreadyInitialized");
      id = message.id;
      open = true;
      sent = {};
      wanted.clear();
      post("initialDelivery", { ...changes(), apiInterface: [...Object.keys(embed.commands), ...GETTERS] });
    } else if (message.event === "command" && typeof message.func === "string") {
      const args = Array.isArray(message.args) ? message.args : message.args == null || message.args === "" ? [] : [message.args];
      if (message.func === "addEventListener") subscribe(String(args[0]));
      else if (message.func === "removeEventListener") wanted.delete(String(args[0]));
      else if (Object.hasOwn(embed.commands, message.func)) embed.commands[message.func](...args);
      if (/^(cue|load)/.test(message.func)) sent = {};
      deliver();
    }
  };

  const unwatch = embed.watch((event, data) => {
    deliver();
    if (wanted.has(event)) post(event, data);
  });
  const timer = setInterval(deliver, 250);
  window.addEventListener("message", onMessage);
  post("readyToListen");
  return () => {
    unwatch();
    clearInterval(timer);
    window.removeEventListener("message", onMessage);
  };
}
