"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { Icon } from "@/components/icons";

type Shell = { drawerAt: string | null; setDrawer: (open: boolean) => void; toggleGuide: () => void };

const ShellContext = createContext<Shell>({ drawerAt: null, setDrawer: () => {}, toggleGuide: () => {} });

export const useShell = () => useContext(ShellContext);

export const noGuidePage = (path: string) => path === "/watch" || path === "/premium" || path.startsWith("/clip/") || path.startsWith("/account") || path.startsWith("/playables/");

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [drawerAt, setDrawerAt] = useState<string | null>(null);
  const setDrawer = useCallback((open: boolean) => setDrawerAt(open ? location.pathname : null), []);

  const toggleGuide = useCallback(() => {
    if (!noGuidePage(location.pathname) && innerWidth >= 1312) {
      const mini = document.documentElement.classList.toggle("guide-mini");
      localStorage.setItem("guide-mini", mini ? "1" : "0");
    } else setDrawerAt((at) => (at === location.pathname ? null : location.pathname));
  }, []);

  return <ShellContext.Provider value={{ drawerAt, setDrawer, toggleGuide }}>{children}</ShellContext.Provider>;
}

export function Content({ children }: { children: React.ReactNode }) {
  return (
    <div id="content" tabIndex={-1} className="has-guide pt-14 outline-none">
      {children}
    </div>
  );
}

export function GuideButton() {
  const { toggleGuide } = useShell();
  return (
    <button aria-label="Guide" onClick={toggleGuide} className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover active:bg-press">
      <Icon name="menu" />
    </button>
  );
}
