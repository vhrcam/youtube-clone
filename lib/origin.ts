import "server-only";
import { headers } from "next/headers";

export async function origin() {
  const h = await headers();
  const first = (name: string) => h.get(name)?.split(",")[0].trim();
  return `${first("x-forwarded-proto") ?? "http"}://${first("x-forwarded-host") ?? h.get("host")}`;
}
