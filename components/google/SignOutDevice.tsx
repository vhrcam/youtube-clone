"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "@/components/Toast";
import { signOutDevice } from "@/lib/actions/google";

export default function SignOutDevice({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() =>
        start(async () => {
          await signOutDevice(id);
          router.refresh();
          toast(`Signed out of ${name}`);
        })
      }
      className="h-10 shrink-0 rounded-full px-3 text-sm font-medium text-[#0b57d0] hover:bg-[#0b57d0]/[.08] disabled:opacity-40 dark:text-[#a8c7fa] dark:hover:bg-[#a8c7fa]/[.08]"
    >
      Sign out
    </button>
  );
}
