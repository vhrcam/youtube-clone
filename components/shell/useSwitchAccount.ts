import { usePathname } from "next/navigation";
import { toast } from "@/components/Toast";
import { switchAccount } from "@/lib/actions/account";
import type { AccountChannel } from "@/lib/session";

/* eslint-disable @next/next/no-location-assign-relative-destination -- a full load drops the other channel's pages kept in memory */
export default function useSwitchAccount() {
  const pathname = usePathname();
  return async (accountId: string, channel?: AccountChannel, home = false) => {
    const result = await switchAccount(accountId, channel && !channel.home ? channel.id : null);
    if ("error" in result) return toast(result.error ?? "Something went wrong");
    if (result.studio || pathname.startsWith("/studio")) location.assign("/studio");
    else if (home) location.assign("/");
    else location.reload();
  };
}
