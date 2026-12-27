import "server-only";
import { cookies } from "next/headers";
import { viewer } from "./session";

export const RESTRICTED_COOKIE = "restricted";

export async function restrictedMode() {
  return (await cookies()).get(RESTRICTED_COOKIE)?.value === "1";
}

// Search and channel pages still list age-restricted videos to people who can't play them.
export async function restrictedFilter(recommending = true) {
  const hide = (await restrictedMode()) || (recommending && !(await viewer())?.adult);
  return hide ? "v.age_restricted = 0" : "1 = 1";
}
