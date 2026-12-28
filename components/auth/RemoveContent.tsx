"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import { GoogleLogo } from "@/components/Logo";
import { removeContent, verifyPassword } from "@/lib/actions/account";
import type { ChannelRef } from "@/lib/session";
import type { Removal } from "@/lib/removal";
import { Actions, AuthCard, Field, NextButton, TextButton } from "./AuthCard";

const filled =
  "inline-flex h-10 items-center rounded-full bg-[#0b57d0] px-6 text-sm font-medium text-white hover:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_1px_3px_1px_rgba(0,0,0,0.15)] disabled:opacity-40 disabled:hover:shadow-none dark:bg-[#a8c7fa] dark:text-[#062e6f]";

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

type Mode = "hide" | "delete";

const logo = <GoogleLogo className="h-6 w-[74px]" />;

export default function RemoveContent({ email, firstName, channel, hidden, summary }: { email: string; firstName: string; channel: ChannelRef; hidden: boolean; summary: Removal }) {
  const [step, setStep] = useState<"verify" | "remove" | Mode>("verify");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Mode | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [pending, start] = useTransition();

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError("Enter a password");
    start(async () => {
      if (await verifyPassword(password)) {
        setError(null);
        setStep("remove");
      } else setError("Wrong password. Try again or click Forgot password to reset it.");
    });
  };

  const remove = (mode: Mode) =>
    start(async () => {
      const res = await removeContent(password, mode);
      if (res.error) {
        setError(res.error);
        setPassword("");
        setStep("verify");
      } else setStep(mode);
    });

  if (step === "verify")
    return (
      <AuthCard
        logo={logo}
        title={`Hi ${firstName}`}
        subtitle={
          <span className="inline-flex h-8 items-center gap-2 rounded-full border border-[#747775] py-0.5 pr-3 pl-0.5 text-sm font-medium dark:border-[#8e918f]">
            <Avatar src={null} name={email} size={24} />
            {email}
          </span>
        }
      >
        <form onSubmit={verify} className="flex flex-1 flex-col">
          <p className="mb-6 text-sm">To continue, first verify it&apos;s you</p>
          <Field label="Enter your password" value={password} onChange={setPassword} type={show ? "text" : "password"} autoComplete="current-password" autoFocus error={error} />
          <label className="mt-4 flex w-fit cursor-pointer items-center gap-4 text-sm">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-[18px] accent-[#0b57d0]" />
            Show password
          </label>
          <Actions>
            <TextButton href={`/signin/recovery?${new URLSearchParams({ email, next: "/remove_content", add: "1" })}`}>Forgot password?</TextButton>
            <NextButton pending={pending} />
          </Actions>
        </form>
      </AuthCard>
    );

  if (step === "hide" || step === "delete")
    return (
      <AuthCard
        logo={logo}
        title={step === "hide" ? "Your channel is hidden" : "Your content is being deleted"}
        subtitle={
          step === "hide"
            ? "Your channel, videos, playlists and posts are hidden from search and other users. You can restore your channel at any time from Advanced settings."
            : "It may take some time for your channel to be permanently deleted. In the short term, you may continue to view thumbnails of your videos on the site."
        }
      >
        <Actions>
          {step === "hide" && <TextButton href="/account_advanced">Advanced settings</TextButton>}
          <Link href="/" className={filled}>
            Back to YouTube
          </Link>
        </Actions>
      </AuthCard>
    );

  const boxes: Record<Mode, string[]> = {
    hide: ["Your channel, videos, playlists and posts will be hidden from search and other users", "Your channel name, handle and profile picture will remain visible only to you"],
    delete: [`${channel.name}'s videos, comments, messages, playlists and history will be permanently deleted`, "I understand that deleted content can't be recovered"],
  };
  const items = [
    summary.videos && plural(summary.videos, "video", "videos"),
    summary.posts && plural(summary.posts, "post", "posts"),
    summary.comments && plural(summary.comments, "comment", "comments"),
    summary.messages && plural(summary.messages, "live chat message", "live chat messages"),
    summary.playlists && plural(summary.playlists, "playlist", "playlists"),
    "Your watch history and search history",
  ].filter(Boolean) as string[];

  const option = (mode: Mode, title: string, body: React.ReactNode, button: string) => (
    <div className="rounded-lg border border-[#c4c7c5] dark:border-[#444746]">
      <button
        onClick={() => {
          setOpen(open === mode ? null : mode);
          setChecked([]);
        }}
        aria-expanded={open === mode}
        className="flex min-h-14 w-full items-center justify-between gap-4 px-4 text-left text-base hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
      >
        {title}
        <svg viewBox="0 0 24 24" className={`size-6 shrink-0 transition-transform ${open === mode ? "rotate-180" : ""}`} fill="currentColor" aria-hidden>
          <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
        </svg>
      </button>
      {open === mode && (
        <div className="border-t border-[#c4c7c5] px-4 pt-4 pb-5 text-sm leading-5 dark:border-[#444746]">
          {body}
          <div className="mt-4 space-y-3">
            {boxes[mode].map((b) => (
              <label key={b} className="flex cursor-pointer items-start gap-4">
                <input
                  type="checkbox"
                  checked={checked.includes(b)}
                  onChange={(e) => setChecked(e.target.checked ? [...checked, b] : checked.filter((c) => c !== b))}
                  className="mt-px size-[18px] shrink-0 accent-[#0b57d0]"
                />
                {b}
              </label>
            ))}
          </div>
          <div className="mt-6 flex justify-end">
            <button disabled={pending || checked.length < boxes[mode].length} onClick={() => remove(mode)} className={filled}>
              {button}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="bg-white px-6 pt-6 pb-9 min-[600px]:rounded-[28px] min-[600px]:p-9 dark:bg-[#131314] dark:min-[600px]:bg-[#1e1f20]">
      {logo}
      <h1 className="mt-6 text-[36px] leading-[44px] font-normal">Remove YouTube content</h1>
      <div className="mt-6 flex items-center gap-3">
        <Avatar src={channel.avatar} name={channel.name} size={40} />
        <div className="min-w-0">
          <p className="truncate text-base">{channel.name}</p>
          <p className="truncate text-sm text-[#444746] dark:text-[#c4c7c5]">{email}</p>
        </div>
      </div>
      <p className="mt-6 max-w-[720px] text-sm leading-5">
        You can hide your YouTube channel or permanently delete your YouTube content. These steps only remove your YouTube channel, not the Google Account you use to sign in.
      </p>
      <div className="mt-6 max-w-[720px] space-y-3">
        {!hidden &&
          option(
            "hide",
            "I want to hide my content",
            <p>Your channel, videos, playlists and posts will be hidden from search and other users. You can still watch, like and subscribe, and that activity remains private. You can restore your channel at any time.</p>,
            "Hide my channel",
          )}
        {option(
          "delete",
          "I want to permanently delete my content",
          <>
            <p>The following will be permanently deleted:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </>,
          "Delete my content",
        )}
      </div>
    </div>
  );
}
