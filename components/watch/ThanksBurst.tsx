import SuperThanksChip, { thanksColor, ThanksChipIcon } from "@/components/comments/SuperThanksChip";
import { SUPER_THANKS } from "@/lib/supers";

const KEYFRAMES = `@keyframes thanksRise{0%{top:105%;opacity:0;transform:translateX(0) scale(.6)}12%{opacity:1}50%{transform:translateX(var(--sway)) scale(1)}85%{opacity:1}to{top:-20%;opacity:0;transform:translateX(0) scale(1.1)}}@keyframes thanksPop{0%{opacity:0;transform:translate(-50%,-50%) scale(.4)}15%{opacity:1;transform:translate(-50%,-50%) scale(1.15)}25%{transform:translate(-50%,-50%) scale(1)}85%{opacity:1}to{opacity:0;transform:translate(-50%,-50%) scale(1)}}`;

const COUNTS = [8, 14, 22, 34];

export default function ThanksBurst({ amount, loop = false, chip = true, onDone }: { amount: number; loop?: boolean; chip?: boolean; onDone?: () => void }) {
  const tier = Math.max(0, SUPER_THANKS.findLastIndex((p) => amount >= p));
  const { bg } = thanksColor(amount);
  const hearts = Array.from({ length: COUNTS[tier] }, (_, i) => ({
    left: (i * 47 + 11) % 96,
    size: 14 + ((i * 7) % 5) * (4 + tier * 2),
    delay: ((i * 0.23) % 1.4) + (loop ? 0 : 0.1),
    duration: 1.8 + ((i * 13) % 9) / 10,
    sway: ((i * 29) % 41) - 20,
    white: i % 3 === 0,
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <style href="yt-thanks-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      {hearts.map((h, i) => (
        <ThanksChipIcon
          key={i}
          className="absolute"
          onAnimationEnd={i === hearts.length - 1 ? onDone : undefined}
          style={{
            left: `${h.left}%`,
            width: h.size,
            height: h.size,
            color: h.white ? "#ffffff" : bg,
            filter: "drop-shadow(0 1px 2px rgba(0,0,0,.25))",
            ["--sway" as string]: `${h.sway}px`,
            animation: `thanksRise ${h.duration}s ease-out ${h.delay}s ${loop ? "infinite" : "1 both"}`,
          }}
        />
      ))}
      {chip && (
        <div className="absolute top-1/2 left-1/2" style={{ animation: `thanksPop 3s ease-out ${loop ? "infinite" : "1 both"}` }}>
          <SuperThanksChip amount={amount} className="origin-center scale-[2]" />
        </div>
      )}
    </div>
  );
}
