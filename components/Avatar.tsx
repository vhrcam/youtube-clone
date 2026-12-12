const COLORS = ["#5c6bc0", "#ef6c00", "#00897b", "#8e24aa", "#e53935", "#3949ab", "#43a047", "#f4511e", "#6d4c41", "#039be5", "#c2185b", "#7cb342"];

function colorFor(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

export default function Avatar({ src, name, size = 36, className = "" }: { src: string | null; name: string; size?: number; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className={`shrink-0 rounded-full object-cover ${className}`} style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-normal text-white select-none ${className}`}
      style={{ width: size, height: size, background: colorFor(name), fontSize: Math.round(size * 0.55) }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
