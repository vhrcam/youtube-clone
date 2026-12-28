type Props = { size?: number; className?: string };

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const draw = (paths: React.ReactNode) =>
  function QuizSvg({ size = 24, className }: Props) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...line} aria-hidden>
        {paths}
      </svg>
    );
  };

export const QuizIcon = draw(<path d="M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11M8.5 11l3.5 3.5L21 5" />);
export const UndoIcon = draw(<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H8" />);
export const RedoIcon = draw(<path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h6" />);
export const FilmIcon = draw(<path d="M4 6h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM16 10.5l5-3v9l-5-3" />);
export const ZoomOutIcon = draw(<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.2 15.2 21 21M7.5 10.5h6" />);
export const ZoomInIcon = draw(<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.2 15.2 21 21M7.5 10.5h6M10.5 7.5v6" />);

export function Skip({ back = false, size = 24 }: Props & { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 4a8 8 0 1 0 8 8M12 4l3.5-3M12 4l3.5 3" transform={back ? undefined : "matrix(-1 0 0 1 24 0)"} {...line} />
      <text x="12" y="15" textAnchor="middle" fontSize="8" fontWeight="700" fill="currentColor">
        10
      </text>
    </svg>
  );
}
