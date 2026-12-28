"use server";

import { cookies } from "next/headers";
import { isDisplayLanguage, LANGUAGE_COOKIE } from "../displayLanguages";

export async function setLanguage(code: string) {
  if (!isDisplayLanguage(code)) return;
  (await cookies()).set(LANGUAGE_COOKIE, code, { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}
