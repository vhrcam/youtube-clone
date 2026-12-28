const pill = "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap has-[>svg]:gap-[7px] has-[>svg]:pl-2.5 disabled:cursor-default disabled:bg-chip disabled:text-text/40";
export const primary = `${pill} bg-cta text-cta-text hover:opacity-90`;
export const secondary = `${pill} bg-chip hover:bg-chip-hover`;
export const danger = `${pill} bg-[#cc0000] text-white hover:opacity-90`;

export const chip = (on: boolean) => `flex h-8 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-medium ${on ? "bg-chip-active text-chip-active-text" : "bg-chip hover:bg-chip-hover"}`;
export const card = "rounded-2xl border border-studio-border";
export const input = "rounded-lg border border-studio-border bg-transparent outline-none focus-within:border-text focus-within:ring-1 focus-within:ring-text";

export const tabs = "no-scrollbar -mx-8 flex gap-10 overflow-x-auto border-b border-studio-border px-8";
export const tab = (on: boolean) => `flex h-12 shrink-0 items-center gap-2 border-b-2 text-base font-medium whitespace-nowrap ${on ? "border-text" : "border-transparent text-muted hover:text-text"}`;
