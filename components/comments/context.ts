"use client";

import { createContext, useContext } from "react";
import type { CommentItem, Target } from "@/lib/comments";
import type { ChannelRef } from "@/lib/session";

export type CommentsEnv = {
  target: Target;
  link: (comment: CommentItem) => string;
  highlight: CommentItem[];
  now: number;
  signedIn: boolean;
  viewerName: string | null;
  channel: ChannelRef | null;
  owner: ChannelRef;
  isOwner: boolean;
  moderator: boolean;
  paused: boolean;
  askSignIn: (at: HTMLElement) => void;
  ensureChannel: () => Promise<boolean>;
  changeCount: (delta: number) => void;
  reload: () => void;
};

export const CommentsContext = createContext<CommentsEnv | null>(null);

export const useComments = () => useContext(CommentsContext)!;

export const LINE = "border-[#e5e5e5] dark:border-[#3f3f3f]";
