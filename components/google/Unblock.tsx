"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "@/components/Toast";
import { blockPerson } from "@/lib/actions/blocks";
import { Symbol } from "./icons";

export default function Unblock({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (on: boolean) =>
    start(async () => {
      await blockPerson(id, on);
      router.refresh();
      if (!on) toast(`Unblocked ${name}`, { action: { label: "Undo", onClick: () => set(true) } });
    });
  return (
    <button
      aria-label={`Unblock ${name}`}
      title="Unblock"
      disabled={pending}
      onClick={() => set(false)}
      className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-[#444746]/[.08] disabled:opacity-40 dark:hover:bg-[#c4c7c5]/[.08]"
    >
      <Symbol name="close" />
    </button>
  );
}
