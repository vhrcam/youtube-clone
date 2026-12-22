"use client";

import { useSearchParams } from "next/navigation";
import SubscribeButton from "./SubscribeButton";

export default function ChannelSubscribe({ avatar, detail, ...props }: Omit<React.ComponentProps<typeof SubscribeButton>, "ask"> & { avatar: string | null; detail: string }) {
  const ask = useSearchParams().get("sub_confirmation") === "1";
  return <SubscribeButton {...props} ask={ask ? { avatar, detail } : null} />;
}
