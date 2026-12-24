const LOADER = `(() => {
  const host = new URL(document.currentScript.src).origin;
  window.YT ??= { loading: 0, loaded: 0 };
  window.YTConfig ??= { host };
  if (YT.loading) return;
  YT.loading = 1;
  const waiting = [];
  YT.ready = (fn) => (YT.loaded ? fn() : waiting.push(fn));
  YT.setConfig = (config) => Object.assign(YTConfig, config);
  window.onYTReady = () => {
    YT.loaded = 1;
    for (const fn of waiting) {
      try {
        fn();
      } catch {}
    }
  };
  const script = document.createElement("script");
  script.id = "www-widgetapi-script";
  script.src = host + "/www-widgetapi.js";
  script.nonce = document.currentScript.nonce;
  document.head.append(script);
})();
`;

export function GET() {
  return new Response(LOADER, { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
}
