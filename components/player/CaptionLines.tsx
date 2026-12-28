import type { captionCss } from "./captionStyle";

export default function CaptionLines({ lines, css }: { lines: string[]; css: ReturnType<typeof captionCss> }) {
  return (
    <div translate="no" style={css.window}>
      {lines.map((text, i) => (
        <div key={i}>
          <span className="inline-block px-[0.25em] align-top whitespace-pre-wrap" style={css.text}>
            {text}
          </span>
        </div>
      ))}
    </div>
  );
}
