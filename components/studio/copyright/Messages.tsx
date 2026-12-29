"use client";

import { useState } from "react";
import type { SentMessage } from "@/lib/copyright";
import { formatDate } from "@/lib/format";
import usePages from "../Pager";
import StudioDialog from "../StudioDialog";
import VideoCell from "./VideoCell";

export default function Messages({ rows }: { rows: SentMessage[] }) {
  const [open, setOpen] = useState<SentMessage | null>(null);
  const { shown, pager } = usePages(rows);
  return (
    <>
      <div className="-mx-8 overflow-x-auto border-t border-studio-border">
        <table className="w-full min-w-[800px] border-collapse text-left text-sm">
          <thead>
            <tr className="h-12 border-b border-studio-border text-xs text-muted">
              <th className="pl-8 font-medium">Video</th>
              <th className="w-[40%] pl-4 font-medium">Message</th>
              <th className="w-[150px] pr-8 pl-4 font-medium">Date sent</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id} className="h-[86px] border-b border-studio-border hover:bg-chip/50">
                <td className="py-2 pl-8">
                  <VideoCell title={m.video.title} by={m.channel.name} thumbnail={m.video.thumbnail} duration={m.video.duration} />
                </td>
                <td className="pl-4">
                  <button type="button" onClick={() => setOpen(m)} className="line-clamp-2 text-left text-muted hover:text-text">
                    {m.text}
                  </button>
                </td>
                <td className="pr-8 pl-4">{formatDate(m.at)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={3} className="py-16 text-center text-base text-muted">
                  No messages sent
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > 0 && pager}
      {open && (
        <StudioDialog title={`Message to ${open.channel.name}`} width={640} scroll onClose={() => setOpen(null)}>
          <p className="text-sm leading-5 whitespace-pre-line">{open.text}</p>
        </StudioDialog>
      )}
    </>
  );
}
