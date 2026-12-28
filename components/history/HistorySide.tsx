"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/watch/Modal";
import { clearWatchHistory, setHistoryPaused } from "@/lib/actions/history";
import { HistoryIcon } from "./icons";

const row = "flex h-10 w-fit items-center gap-3 rounded-full pr-4 pl-3 text-sm font-medium hover:bg-hover active:bg-press";

function Action({ icon, children, onClick, href }: { icon: ReactNode; children: ReactNode; onClick?: () => void; href?: string }) {
  if (href)
    return (
      <Link href={href} className={row}>
        {icon}
        {children}
      </Link>
    );
  return (
    <button onClick={onClick} className={row}>
      {icon}
      {children}
    </button>
  );
}

export default function HistorySide({ paused, query, account }: { paused: boolean; query: string; account: { name: string; email: string } }) {
  const router = useRouter();
  const [text, setText] = useState(query);
  const [dialog, setDialog] = useState<"clear" | "pause" | null>(null);
  const close = () => setDialog(null);
  const search = (q: string) => router.push(q ? `/feed/history?query=${encodeURIComponent(q)}` : "/feed/history");
  const who = (
    <p translate="no" className="text-text">
      {account.name} ({account.email})
    </p>
  );

  return (
    <div className="flex flex-col gap-2">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          search(text.trim());
        }}
        className="mb-4 flex items-center border-b border-text focus-within:-mb-px focus-within:border-b-2"
      >
        <button aria-label="Search watch history" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-hover">
          <Icon name="search" />
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search watch history"
          aria-label="Search watch history"
          className="h-10 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted"
        />
        {text && (
          <button
            type="button"
            aria-label="Clear search query"
            onClick={() => {
              setText("");
              if (query) search("");
            }}
            className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-hover"
          >
            <Icon name="close" />
          </button>
        )}
      </form>
      <Action icon={<HistoryIcon name="trash" />} onClick={() => setDialog("clear")}>
        Clear all watch history
      </Action>
      <Action icon={<HistoryIcon name={paused ? "play" : "pause"} />} onClick={() => setDialog("pause")}>
        {paused ? "Turn on watch history" : "Pause watch history"}
      </Action>
      <Action icon={<Icon name="settings" />} href="/myactivity/product/youtube">
        Manage all history
      </Action>
      <div className="mt-4 flex flex-col gap-2 border-t border-divider pt-4">
        <Action icon={<Icon name="comment" />} href="/myactivity/page?page=youtube_comments">
          Comments
        </Action>
        <Action icon={<Icon name="createPost" />} href="/myactivity/page?page=youtube_posts_activity">
          Posts
        </Action>
        <Action icon={<HistoryIcon name="liveChat" />} href="/myactivity/page?page=youtube_live_chat">
          Live chat
        </Action>
      </div>

      {dialog === "clear" && (
        <Confirm
          title="Clear watch history?"
          action="Clear watch history"
          onClose={close}
          onConfirm={async () => {
            await clearWatchHistory();
            router.refresh();
            toast("Watch history cleared");
          }}
        >
          {who}
          <p>Your YouTube watch history will be cleared from all YouTube apps on all devices.</p>
          <p>Your video recommendations will be reset, but may still be influenced by activity on other Google products. To learn more, visit My Activity.</p>
        </Confirm>
      )}
      {dialog === "pause" && (
        <Confirm
          title={paused ? "Turn on watch history?" : "Pause watch history?"}
          action={paused ? "Turn on" : "Pause"}
          onClose={close}
          onConfirm={async () => {
            await setHistoryPaused(!paused);
            router.refresh();
            toast(paused ? "Watch history is on" : "Watch history paused");
          }}
        >
          {who}
          {paused ? (
            <p>Your YouTube watch history makes it easy to find videos you recently watched, and improves your recommendations in YouTube and other Google products.</p>
          ) : (
            <>
              <p>Pausing YouTube watch history can make it harder to find videos you watched, and you may see fewer recommendations for new videos in YouTube and other Google products.</p>
              <p>
                Remember, pausing this setting doesn&apos;t delete any previous activity, but you can view, edit and delete your private YouTube watch history data anytime. When you pause and clear
                your watch history, YouTube features that rely on history to personalize your experience are disabled.
              </p>
            </>
          )}
        </Confirm>
      )}
    </div>
  );
}
