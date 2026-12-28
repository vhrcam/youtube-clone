import { TEXT_MAX } from "@/lib/endscreenLayout";
import { input } from "../styles";

export default function TextBox({ label, value = "", onChange }: { label: string; value?: string; onChange: (text: string) => void }) {
  return (
    <label className={`${input} block px-3 py-2`}>
      <span className="block text-xs text-muted">{label}</span>
      <input value={value} maxLength={TEXT_MAX} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full bg-transparent outline-none" />
      <span className="block text-right text-xs text-muted tabular-nums">{`${value.length}/${TEXT_MAX}`}</span>
    </label>
  );
}
