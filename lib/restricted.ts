import "server-only";
import { cookies } from "next/headers";

export const RESTRICTED_COOKIE = "restricted";

export async function restrictedMode() {
  return (await cookies()).get(RESTRICTED_COOKIE)?.value === "1";
}

export async function restrictedFilter() {
  return (await restrictedMode()) ? "v.age_restricted = 0" : "1 = 1";
}
