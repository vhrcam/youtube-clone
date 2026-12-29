"use client";

export default function SkipNavigation() {
  return (
    <button
      onClick={() => document.getElementById("content")?.focus()}
      className="absolute left-1/2 z-10 h-9 -translate-x-1/2 rounded-full bg-cta px-4 text-sm font-medium text-cta-text not-focus-visible:sr-only"
    >
      Skip navigation
    </button>
  );
}
