"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import type { EditState } from "@/lib/editTypes";
import type { EditorData } from "@/lib/editorData";
import AdSlots from "./AdSlots";
import Blurs from "./Blurs";
import Cards from "./Cards";
import EndScreens from "./EndScreens";
import { BlurIcon, NoteIcon, QuizIcon, ScissorsIcon } from "./icons";
import Quizzes from "./Quizzes";
import Songs from "./Songs";
import Trim from "./Trim";

export const TOOLS = {
  trim: { label: "Trim & cut", title: "Trim & cut", icon: <ScissorsIcon /> },
  blur: { label: "Blur", title: "Blur", icon: <BlurIcon /> },
  faces: { label: "Blur", title: "Blur", icon: <BlurIcon /> },
  audio: { label: "Audio", title: "Audio", icon: <NoteIcon /> },
  end: { label: "End screen", title: "End Screens", icon: <Icon name="endScreen" /> },
  cards: { label: "Info cards", title: "Cards", icon: <Icon name="info" /> },
  ads: { label: "Mid-roll ad slots", title: "Mid-roll ad slots", icon: <Icon name="purchases" /> },
  quizzes: { label: "Quizzes", title: "Quizzes", icon: <QuizIcon /> },
} satisfies Record<string, { label: string; title: string; icon: ReactNode }>;
export type ToolName = keyof typeof TOOLS;

export function Tool({ name, data, onClose, onSaved }: { name: ToolName; data: EditorData; onClose: () => void; onSaved: (state?: EditState) => void }) {
  const done = { onClose, onSaved };
  if (name === "trim") return <Trim {...done} />;
  if (name === "blur" || name === "faces") return <Blurs faceBlur={name === "faces"} {...done} />;
  if (name === "audio") return <Songs {...done} />;
  if (name === "end") return <EndScreens data={data} {...done} />;
  if (name === "cards") return <Cards data={data} {...done} />;
  if (name === "ads") return data.ads && <AdSlots ads={data.ads} {...done} />;
  return <Quizzes saved={data.quizzes} {...done} />;
}
