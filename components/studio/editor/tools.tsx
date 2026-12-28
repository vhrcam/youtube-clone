"use client";

import type { ReactNode } from "react";
import type { EditState } from "@/lib/editTypes";
import type { EditorData } from "@/lib/editorData";
import { QuizIcon, ScissorsIcon } from "./icons";
import Quizzes from "./Quizzes";
import Trim from "./Trim";

export const TOOLS = {
  trim: { label: "Trim & cut", title: "Trim & cut", icon: <ScissorsIcon /> },
  quizzes: { label: "Quizzes", title: "Quizzes", icon: <QuizIcon /> },
} satisfies Record<string, { label: string; title: string; icon: ReactNode }>;
export type ToolName = keyof typeof TOOLS;

export function Tool({ name, data, onClose, onSaved }: { name: ToolName; data: EditorData; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const done = { onClose, onSaved };
  if (name === "trim") return <Trim {...done} />;
  return <Quizzes saved={data.quizzes} {...done} />;
}
