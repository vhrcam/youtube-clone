"use client";

import { useSyncExternalStore } from "react";

export type Upload = { key: number; name: string; id: string | null; sent: number; done: boolean; error: string | null };

let list: Upload[] = [];
let count = 0;
const listeners = new Set<() => void>();
const NONE: Upload[] = [];

function change(next: Upload[]) {
  list = next;
  listeners.forEach((tell) => tell());
}

const warn = (e: BeforeUnloadEvent) => e.preventDefault();
const busy = () => list.some((u) => !u.done && !u.error);

function patch(key: number, values: Partial<Upload>) {
  change(list.map((u) => (u.key === key ? { ...u, ...values } : u)));
  if (!busy()) window.removeEventListener("beforeunload", warn);
}

export function useUploads() {
  return useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => list,
    () => NONE,
  );
}

export const clearUploads = () => change(list.filter((u) => !u.done && !u.error));

export async function startUpload(file: File, playlist?: string): Promise<{ id: string } | { error: string }> {
  const key = ++count;
  change([...list, { key, name: file.name, id: null, sent: 0, done: false, error: null }]);
  window.addEventListener("beforeunload", warn);
  const fail = (error: string) => {
    patch(key, { error });
    return { error };
  };
  if (!file.type.startsWith("video/")) return fail("Invalid file format.");
  if (file.size < 2048) return fail("Rejected (file too small)");
  const res = await fetch("/api/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fileName: file.name, playlist }) }).catch(() => null);
  const { id, error } = ((await res?.json().catch(() => null)) ?? {}) as { id?: string; error?: string };
  if (!id) return fail(error ?? "Upload failed. Try again.");
  patch(key, { id });
  const xhr = new XMLHttpRequest();
  xhr.open("PUT", `/api/upload/${id}`);
  xhr.upload.onprogress = (e) => e.lengthComputable && patch(key, { sent: Math.floor((e.loaded / e.total) * 100) });
  xhr.onload = () => (xhr.status === 200 ? patch(key, { sent: 100, done: true }) : fail("Upload failed. Try again."));
  xhr.onerror = () => fail("Upload failed. Check your connection and try again.");
  xhr.send(file);
  return { id };
}
