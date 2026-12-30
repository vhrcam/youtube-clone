"use client";

import { useEffect, useSyncExternalStore } from "react";

type Fiber = { alternate: Fiber | null; return: Fiber | null; flags: number };

const ATTRIBUTES = ["aria-label", "placeholder", "title", "alt"];
const KEPT = "[translate=no], script, style, [contenteditable=true]";
const UNMOUNTED = 4098;
const ENGLISH = /^\/(studio|signin|signup|myaccount|myactivity)(\/|$)/;

function watch(translate: (text: string) => string | null) {
  const root = document.documentElement;
  const key = Object.keys(root).find((k) => k.startsWith("__reactFiber$"))!;
  const fiber = (node: Node) => (node as unknown as Record<string, Fiber | undefined>)[key];
  const waiting = new Map<Node, number>();
  let timer = 0;

  // React compares the server's text with its own when it hydrates, so a part's text has to stay English until React has mounted it.
  const mounted = (node: Node) => {
    const own = fiber(node) ?? (node.parentNode?.childNodes.length === 1 ? fiber(node.parentNode) : undefined);
    if (!own) return false;
    for (let f: Fiber | null = own; f && !f.alternate; f = f.return) if (f.flags & UNMOUNTED) return false;
    return true;
  };

  const swapText = (node: Text) => {
    const text = translate(node.data);
    if (text != null && text !== node.data) node.data = text;
  };
  const swapAttribute = (el: Element, name: string) => {
    const value = el.getAttribute(name);
    const text = value && translate(value);
    if (text && text !== value) el.setAttribute(name, text);
  };
  const swap = (node: Node) => {
    if (node instanceof Text) swapText(node);
    else if (node instanceof Element) for (const name of ATTRIBUTES) swapAttribute(node, name);
  };

  const scan = (top: Node, tries = 0) => {
    const el = top instanceof Element ? top : top.parentElement;
    if (!top.isConnected || !el || el.closest(KEPT) || ENGLISH.test(location.pathname)) return;
    const visit = (node: Node) => {
      if (node instanceof Element ? node.matches(KEPT) : !node.nodeValue?.trim() || node.parentNode instanceof HTMLTextAreaElement) return NodeFilter.FILTER_REJECT;
      if (mounted(node)) return NodeFilter.FILTER_ACCEPT;
      if (tries < 160) waiting.set(node, tries + 1);
      return NodeFilter.FILTER_REJECT;
    };
    const walker = document.createTreeWalker(top, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, visit);
    if (visit(top) === NodeFilter.FILTER_ACCEPT) for (let node: Node | null = top; node; node = walker.nextNode()) swap(node);
  };

  const finish = () => {
    observer.takeRecords();
    if (waiting.size && !timer) timer = window.setTimeout(retry, Math.min(...waiting.values()) > 100 ? 1000 : 100);
  };
  const retry = () => {
    timer = 0;
    const nodes = [...waiting];
    waiting.clear();
    for (const [node, tries] of nodes) scan(node, tries);
    finish();
  };

  const observer = new MutationObserver((changes) => {
    for (const { type, target, attributeName, addedNodes } of changes) {
      if (type === "childList") addedNodes.forEach((node) => scan(node));
      else if (type === "characterData") scan(target);
      else if (!ENGLISH.test(location.pathname) && mounted(target) && !(target as Element).closest(KEPT)) swapAttribute(target as Element, attributeName!);
    }
    finish();
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: ATTRIBUTES });
  scan(root);
  finish();

  return () => {
    observer.disconnect();
    clearTimeout(timer);
  };
}

const current = () => document.documentElement.lang;

export const useDisplayLanguage = () => useSyncExternalStore(() => () => {}, current, () => "en");

export default function Translate() {
  useEffect(() => {
    const lang = current();
    if (lang === "en") return;
    let stop: (() => void) | undefined;
    let left = false;
    Promise.all([fetch(`/lang/${lang}.json`).then((r) => (r.ok ? r.json() : {})), import("@/lib/translate")]).then(([words, { translator }]) => {
      if (!left) stop = watch(translator(lang, words));
    });
    return () => {
      left = true;
      stop?.();
    };
  }, []);
  return null;
}
