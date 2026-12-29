import { cookies } from "next/headers";
import { HIDDEN_TOPICS, topicPanel } from "@/lib/topics";
import TopicCard from "./TopicCard";

export default async function TopicPanel({ text }: { text: string }) {
  const panel = topicPanel(text);
  if (!panel) return null;
  const hidden = (await cookies()).get(HIDDEN_TOPICS)?.value.split(".") ?? [];
  return hidden.includes(panel.id) ? null : <TopicCard key={panel.id} panel={panel} />;
}
