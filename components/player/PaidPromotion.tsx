import type { CSSProperties } from "react";

const KEYFRAMES = `@keyframes promo{0%{visibility:hidden;opacity:0;clip-path:inset(0 calc(100% - 32px) 0 0 round 12px);animation-timing-function:cubic-bezier(.4,0,0,1)}2.4%{opacity:1}9.5%{clip-path:inset(0 round 12px)}95.2%{opacity:1;clip-path:inset(0 round 12px);animation-timing-function:cubic-bezier(.4,0,0,1)}100%{opacity:0;clip-path:inset(0 calc(100% - 32px) 0 0 round 12px)}}`;

export default function PaidPromotion({ className, style, onDone }: { className: string; style?: CSSProperties; onDone: () => void }) {
  return (
    <>
      <style href="yt-promo-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <a
        href="https://support.google.com/youtube/answer/10588440"
        target="_blank"
        rel="noreferrer"
        className={`${className} w-max animate-[promo_10.5s_linear_1s_both] rounded-xl bg-black/60 px-2 py-1 text-sm leading-5 font-medium text-white backdrop-blur-[16px]`}
        style={style}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={onDone}
      >
        Includes paid promotion
      </a>
    </>
  );
}
