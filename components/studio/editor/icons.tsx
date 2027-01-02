type Props = { size?: number; className?: string };

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const draw = (paths: React.ReactNode) =>
  function EditorIcon({ size = 24, className }: Props) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...line} aria-hidden>
        {paths}
      </svg>
    );
  };

const DOTS = [2.3, 6.3, 10.3, 14.3, 18.3, 22.3].flatMap((x, i, all) => all.map((y, j) => [x, y, [1.6, 1.3, 1, 0.8, 0.5][Math.floor(Math.hypot(i - 2.5, j - 2.5) * 2 - 1)] ?? 0]));

export const ScissorsIcon = draw(<path d="M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.2 8.2 21 21M8.2 15.8 12 12M14.5 9.5 21 3" />);
export const BlurIcon = draw(<g stroke="none" fill="currentColor">{DOTS.map(([x, y, r]) => r > 0 && <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}</g>);
export const NoteIcon = draw(<path d="M8.5 21.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM12 18V3l7.5 4.2v5L12 8.4" />);
export const ReplaceSongIcon = draw(<path d="M15 20.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17.5 18V9.5l3.5 1M4 10a5 5 0 0 1 8.5-3.5L14 8M14 4v4h-4M12 13a5 5 0 0 1-7 .5L3.5 12M3.5 16v-4h4" />);
export const EraseSongIcon = draw(<path d="M8.5 21.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM12 18v-6M12 7V3l7.5 4.2v5L15.5 10M3 3l18 18" />);
export const QuizIcon = draw(<path d="M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11M8.5 11l3.5 3.5L21 5" />);
export const GridIcon = draw(<g stroke="none" fill="currentColor">{[4, 10, 16].flatMap((x) => [4, 10, 16].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="4" height="4" rx=".5" />))}</g>);
export const WarningIcon = draw(<path d="M12 4 2.8 20h18.4ZM12 10v5M12 17.4v.1" />);
export const ShapesIcon = draw(<path d="M14 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h4M15 20a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z" />);
export const MixIcon = draw(<path d="M4 6h9M18 6h2M15.5 3.5v5M4 12h3M12 12h8M9.5 9.5v5M4 18h9M18 18h2M15.5 15.5v5" />);
export const RoundPlayIcon = draw(<path d="M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM10 8.3v7.400l5.8-3.7Z" />);
export const RoundPauseIcon = draw(<path d="M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM9.7 8.500v7M14.3 8.500v7" />);
export const PlayIcon = draw(<path stroke="none" fill="currentColor" d="M7 4.5v15a.8.8 0 0 0 1.2.7l12-7.5a.8.8 0 0 0 0-1.4l-12-7.5a.8.8 0 0 0-1.2.7Z" />);
export const SpeakerIcon = draw(<path d="M11 5.5 6.8 9H3.5v6h3.3l4.2 3.5v-13ZM14.5 9.2a4 4 0 0 1 0 5.6M17 6.5a7.8 7.8 0 0 1 0 11" />);
export const MutedIcon = draw(<path d="M11 5.5 6.8 9H3.5v6h3.3l4.2 3.5v-13ZM15 9.5l5 5M20 9.5l-5 5" />);
export const UndoIcon = draw(<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H8" />);
export const RedoIcon = draw(<path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h6" />);
export const FilmIcon = draw(<path d="M4 6h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM16 10.5l5-3v9l-5-3" />);
export const ZoomOutIcon = draw(<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.2 15.2 21 21M7.5 10.5h6" />);
export const ZoomInIcon = draw(<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.2 15.2 21 21M7.5 10.5h6M10.5 7.5v6" />);

export const RadioDot = ({ on }: { on: boolean }) => <span className="grid size-[21px] shrink-0 place-items-center rounded-full border-2 border-text">{on && <span className="size-2.5 rounded-full bg-text" />}</span>;

export function Skip({ back = false, size = 24 }: Props & { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M5.5 1.5 2 5l3.5 3.5M2.5 5H13a8.2 8.2 0 0 1 0 16.5" transform={back ? undefined : "matrix(-1 0 0 1 24 0)"} {...line} />
      <text x={back ? 11 : 13} y="16.8" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">
        10
      </text>
    </svg>
  );
}
