"use client";

import { useEffect } from "react";

const THUMBS = 'a[href^="/watch"] img[src^="/vi/"]';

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
    let sending = 0;

    const send = () => {
      window.clearTimeout(sending);
      sending = 0;
      for (const [source, items] of waiting) navigator.sendBeacon("/api/impressions", JSON.stringify({ source, items }));
      waiting.clear();
    };

    const count = (img: HTMLImageElement) => {
      timers.delete(img);
      const link = img.closest("a");
      const page = `${location.href} ${img.src}`;
      if (!link || counted.get(img) === page || img.closest("[data-player]")) return;
      counted.set(img, page);
      const { pathname, searchParams } = new URL(img.src);
      const source = surface(link);
      const list = waiting.get(source) ?? [];
      waiting.set(source, [...list, { id: pathname.split("/")[2], ab: searchParams.get("ab") ?? undefined }]);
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
      if (el.matches(THUMBS)) {
        seen.unobserve(el);
        seen.observe(el);
      } else el.querySelectorAll(THUMBS).forEach((img) => seen.observe(img));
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
