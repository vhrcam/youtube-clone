"use client";

import { useEffect, useState } from "react";
import { loadEditor } from "@/lib/actions/editor";
import type { EditorData } from "@/lib/editorData";
import Editor from "./Editor";
import { QuizIcon } from "./icons";
import Quizzes from "./Quizzes";

const TOOLS = {
  quizzes: { title: "Quizzes", icon: <QuizIcon /> },
};
export type Tool = keyof typeof TOOLS;

export default function EditorDialog({ tool, videoId, onClose, onSaved }: { tool: Tool; videoId: string; onClose: () => void; onSaved: () => void }) {
  const [data, setData] = useState<EditorData | null>(null);
  useEffect(() => {
    loadEditor(videoId).then(setData, () => {});
  }, [videoId]);
  if (!data) return <div className="fixed inset-0 z-[2200] bg-scrim" />;
  return (
    <Editor video={data.video} title={TOOLS[tool].title} dialog={{ icon: TOOLS[tool].icon, onClose }}>
      <Quizzes saved={data.quizzes} onClose={onClose} onSaved={onSaved} />
    </Editor>
  );
}
