"use client";

import { useEffect } from "react";

const SHOWN = 'a[href^="/watch"] img[src^="/vi/"], article[data-post]';

function surface(link: HTMLAnchorElement) {
  const path = location.pathname;
  if (new URL(link.href).searchParams.has("list") || path === "/playlist") return "playlist";
  if (path === "/watch") return "suggested";
  if (path === "/results") return "search";
  return path.startsWith("/@") || path.startsWith("/channel/") ? "channel" : "browse";
}

export default function Impressions() {
  useEffect(() => {
    const timers = new Map<Element, number>();
    const counted = new WeakMap<Element, string>();
    const waiting = new Map<string, { id: string; ab?: string }[]>();
    const posts = new Set<string>();
    let sending = 0;

    const send = () => {
      window.clearTimeout(sending);
      sending = 0;
      const report = (body: object) => navigator.sendBeacon("/api/impressions", JSON.stringify(body));
      for (const [source, items] of waiting) report({ source, items });
      if (posts.size) report({ posts: [...posts] });
      waiting.clear();
      posts.clear();
    };

    const count = (el: HTMLElement) => {
      timers.delete(el);
      const src = el instanceof HTMLImageElement ? el.src : "";
      const page = `${location.href} ${src}`;
      if (counted.get(el) === page || el.closest("[data-player]")) return;
      counted.set(el, page);
      if (src) {
        const { pathname, searchParams } = new URL(src);
        const source = surface(el.closest("a")!);
        const list = waiting.get(source) ?? [];
        waiting.set(source, [...list, { id: pathname.split("/")[2], ab: searchParams.get("ab") ?? undefined }]);
      } else posts.add(el.dataset.post!);
      sending ||= window.setTimeout(send, 1500);
    };

    const seen = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          window.clearTimeout(timers.get(target));
          if (isIntersecting) timers.set(target, window.setTimeout(count, 1000, target));
          else timers.delete(target);
        }
      },
      { threshold: 0.5 },
    );

    const watch = (el: Element) => {
      if (el.matches(SHOWN)) {
        seen.unobserve(el);
        seen.observe(el);
      } else el.querySelectorAll(SHOWN).forEach((shown) => seen.observe(shown));
    };

    const changes = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "attributes") watch(m.target as Element);
        else for (const node of m.addedNodes) if (node instanceof Element) watch(node);
      }
    });

    const onHide = () => document.visibilityState === "hidden" && send();
    watch(document.body);
    changes.observe(document.body, { childList: true, subtree: true, attributeFilter: ["src"] });
    document.addEventListener("visibilitychange", onHide);
    return () => {
      send();
      seen.disconnect();
      changes.disconnect();
      for (const t of timers.values()) window.clearTimeout(t);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  return null;
}
