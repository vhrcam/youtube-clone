const M = "0 -960 960 960";

const PATHS = {
  shuffle: [M, "M560-160v-80h104L537-367l57-57 126 126v-102h80v240H560Zm-344 0-56-56 504-504H560v-80h240v240h-80v-104L216-160Zm151-377L160-744l56-56 207 207-56 56Z"],
  top: [M, "M160-760v-80h640v80H160Zm280 640v-408L336-424l-56-56 200-200 200 200-56 56-104-104v408h-80Z"],
  bottom: [M, "M160-120v-80h640v80H160Zm320-160L280-480l56-56 104 104v-408h80v408l104-104 56 56-200 200Z"],
  play: ["0 0 24 24", "M5 4.623v14.754a1.5 1.5 0 002.26 1.293l12.54-7.377a1.5 1.5 0 000-2.586L7.26 3.33A1.5 1.5 0 005 4.623Z"],
  drag: ["0 0 24 24", "M20 5H4a1 1 0 000 2h16a1 1 0 100-2Zm0 6H4a1 1 0 000 2h16a1 1 0 000-2Zm0 6H4a1 1 0 000 2h16a1 1 0 000-2Z"],
  removeWatched: [M, "M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h560v-560H200v560Zm140-120 140-140 140 140 56-56-140-140 140-140-56-56-140 140-140-140-56 56 140 140-140 140 56 56Z"],
} as const;

export function PlaylistIcon({ name, className = "size-6" }: { name: keyof typeof PATHS; className?: string }) {
  const [viewBox, d] = PATHS[name];
  return (
    <svg viewBox={viewBox} className={`shrink-0 fill-current ${className}`} aria-hidden>
      <path d={d} />
    </svg>
  );
}
