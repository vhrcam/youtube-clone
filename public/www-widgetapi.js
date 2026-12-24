(() => {
  const { YT, YTConfig } = window;
  const ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  const players = {};
  const widgets = new Map();
  let count = 0;

  const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  function reader(name) {
    const key = name.replace(/^(get|is)(.)/, (_, prefix, letter) => letter.toLowerCase());
    if (key !== "currentTime") return (player) => player.playerInfo[key];
    return ({ playerInfo: info }) => {
      if (info.playerState !== 1) return info.currentTime;
      const passed = (Date.now() / 1000 - info.currentTimeLastUpdated_) * info.playbackRate;
      return info.currentTime + Math.min(Math.max(passed, 0), 1);
    };
  }

  class Player {
    playerInfo = {};
    #id = ++count;
    #host = YTConfig.host;
    #frame;
    #replaced;
    #timer;
    #ready = false;
    #waiting = [];
    #listeners = {};

    constructor(target, options = {}) {
      if (!target) throw new Error("YouTube player element ID required.");
      const el = typeof target === "string" ? document.getElementById(target) : target;
      if (!el) return;
      if (el.tagName === "IFRAME") {
        this.#frame = el;
        this.#host = new URL(el.src).origin;
      } else {
        if (options.host) this.#host = new URL(options.host).origin;
        this.#frame = this.#build(el, options);
        this.#replaced = el;
        el.replaceWith(this.#frame);
      }
      this.#frame.id ||= `widget${this.#id}`;
      players[this.#frame.id] = this;
      widgets.set(this.#id, (e, message) => this.#receive(e, message));
      for (const [event, listener] of Object.entries(options.events ?? {})) this.addEventListener(event, listener);
      this.#frame.addEventListener("load", this.#listen);
      this.#listen();
    }

    #build(el, { videoId = "", width = 640, height = 360, title = "video player", playerVars = {} }) {
      if (videoId && !/^[\w-]{11}$/.test(videoId)) throw new Error("Invalid video id");
      const query = new URLSearchParams();
      for (const [name, value] of Object.entries(playerVars)) for (const v of [value].flat()) if (v != null) query.append(name, v);
      query.set("enablejsapi", 1);
      if (location.host) query.set("origin", location.origin);
      query.set("widgetid", this.#id);
      const frame = document.createElement("iframe");
      for (const { name, value } of el.attributes) if (value) frame.setAttribute(name, value);
      const attributes = { frameborder: 0, allowfullscreen: "", allow: ALLOW, referrerpolicy: "strict-origin-when-cross-origin", title: `YouTube ${title}`, width, height };
      for (const name in attributes) frame.setAttribute(name, attributes[name]);
      frame.src = `${this.#host}/embed${videoId && `/${videoId}`}?${query}`;
      return frame;
    }

    #listen = () => {
      clearInterval(this.#timer);
      this.#timer = setInterval(() => this.#send({ event: "listening" }), 250);
    };

    #send(message) {
      this.#frame?.contentWindow?.postMessage(JSON.stringify({ ...message, id: this.#id, channel: "widget" }), this.#host);
    }

    #command(func, args = []) {
      if (this.#ready) this.#send({ event: "command", func, args });
      else this.#waiting.push([func, args]);
    }

    #sender(name) {
      return (...args) => {
        if (/^(cue|load)/.test(name)) this.playerInfo = {};
        this.#command(name, args);
        return this;
      };
    }

    #update(info) {
      Object.assign(this.playerInfo, info);
      if (info.videoData) this.#frame.title = info.videoData.title || "YouTube video player";
    }

    #open({ apiInterface, ...info }) {
      clearInterval(this.#timer);
      this.playerInfo = {};
      this.#update(info);
      for (const name of apiInterface) {
        this[name] ??= /^(get|is)/.test(name) ? reader(name).bind(null, this) : this.#sender(name);
      }
      this.#ready = true;
      for (const event in this.#listeners) this.#command("addEventListener", [event]);
      for (const [func, args] of this.#waiting.splice(0)) this.#command(func, args);
    }

    #receive({ source, origin }, { event, info }) {
      if (source !== this.#frame.contentWindow || origin !== this.#host) return;
      if (event === "readyToListen") this.#send({ event: "listening" });
      else if (event === "initialDelivery") this.#open(info);
      else if (event === "infoDelivery") this.#update(info);
      else if (event === "alreadyInitialized") clearInterval(this.#timer);
      else for (const { call } of [...(this.#listeners[event] ?? [])]) call({ target: this, data: info });
    }

    addEventListener(event, listener) {
      if (!listener) return this;
      const call = typeof listener === "string" ? (e) => window[listener](e) : listener;
      if (!this.#listeners[event] && this.#ready) this.#command("addEventListener", [event]);
      (this.#listeners[event] ??= []).push({ listener, call });
      return this;
    }

    removeEventListener(event, listener) {
      this.#listeners[event] = (this.#listeners[event] ?? []).filter((l) => l.listener !== listener);
      return this;
    }

    setSize(width, height) {
      this.#frame.width = width;
      this.#frame.height = height;
      return this;
    }

    getIframe() {
      return this.#frame;
    }

    getVideoEmbedCode() {
      const { width, height } = this.#frame;
      const { video_id = "", title } = this.playerInfo.videoData ?? {};
      return `<iframe width="${width}" height="${height}" src="${this.#host}/embed/${video_id}" title="${escape(title || "YouTube video player")}" frameborder="0" allow="${ALLOW}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    }

    getOptions() {
      return [];
    }

    getOption() {}

    destroy() {
      if (!this.#frame) return;
      clearInterval(this.#timer);
      widgets.delete(this.#id);
      delete players[this.#frame.id];
      this.#frame.removeEventListener("load", this.#listen);
      if (this.#replaced) this.#frame.replaceWith(this.#replaced);
      else this.#frame.remove();
      this.#frame = null;
    }
  }

  addEventListener("message", (e) => {
    let message;
    try {
      message = JSON.parse(e.data);
    } catch {
      return;
    }
    widgets.get(Number(message?.id))?.(e, message);
  });

  YT.Player = Player;
  YT.PlayerState = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
  YT.get = (id) => players[id];
  window.onYTReady?.();
  window.onYouTubeIframeAPIReady?.();
  window.onYouTubePlayerAPIReady?.();
})();
