"use client";

import { useEffect, useState } from "react";
import { loadEditor } from "@/lib/actions/editor";
import type { EditorData } from "@/lib/editorData";
import Editor from "./Editor";
import { Tool, type ToolName, TOOLS } from "./tools";

export default function EditorDialog({ tool, videoId, onClose, onSaved }: { tool: ToolName; videoId: string; onClose: () => void; onSaved: () => void }) {
  const [data, setData] = useState<EditorData | null>(null);
  useEffect(() => {
    loadEditor(videoId).then(setData, () => {});
  }, [videoId]);
  if (!data) return <div className="fixed inset-0 z-[2200] bg-scrim" />;
  return (
    <Editor video={data.video} title={TOOLS[tool].title} dialog={{ icon: TOOLS[tool].icon, onClose }} tail={tool === "end"}>
      <Tool name={tool} data={data} onClose={onClose} onSaved={() => onSaved()} />
    </Editor>
  );
}
