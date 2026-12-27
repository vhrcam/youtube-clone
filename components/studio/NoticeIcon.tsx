import { Icon } from "@/components/icons";
import type { Notice } from "@/lib/notices";

const COLORS: Record<Notice["tone"], string> = { red: "text-[#ff4e45]", yellow: "text-[#f9ab00]", gray: "text-muted" };

export default function NoticeIcon({ tone, size = 20 }: { tone: Notice["tone"]; size?: number }) {
  return <Icon name="alert" size={size} className={`shrink-0 ${COLORS[tone]}`} />;
}
