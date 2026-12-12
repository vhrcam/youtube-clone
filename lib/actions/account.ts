"use server";

import { redirect } from "next/navigation";
import { endSession, setThemeCookie } from "../auth";
import { run } from "../db";
import { viewer } from "../session";

export async function signOut() {
  await endSession();
  redirect("/");
}

export async function setTheme(theme: "device" | "dark" | "light") {
  if (!["device", "dark", "light"].includes(theme)) return;
  const me = await viewer();
  if (me) await run("update users set theme = ? where id = ?", [theme, me.id]);
  await setThemeCookie(theme);
}
