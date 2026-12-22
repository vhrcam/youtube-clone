import "server-only";
import { cookies } from "next/headers";
import { newId } from "./ids";
import { viewer } from "./session";

export async function ensureViewerKey() {
  const [me, jar] = await Promise.all([viewer(), cookies()]);
  if (me || jar.get("vk")) return;
  jar.set("vk", newId(), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}
