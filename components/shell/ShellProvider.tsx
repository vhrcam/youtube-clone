"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useState } from "react";
import { Icon } from "@/components/icons";

type Shell = { drawer: boolean; setDrawer: (open: boolean) => void; toggleGuide: () => void; noGuide: boolean };

const ShellContext = createContext<Shell>({ drawer: false, setDrawer: () => {}, toggleGuide: () => {}, noGuide: false });

export const useShell = () => useContext(ShellContext);

const noGuidePage = (path: string) => path === "/watch";

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const noGuide = noGuidePage(pathname);
  const [drawerAt, setDrawerAt] = useState<string | null>(null);
  const drawer = drawerAt === pathname;
  const setDrawer = useCallback((open: boolean) => setDrawerAt(open ? location.pathname : null), []);

  const toggleGuide = useCallback(() => {
    if (!noGuidePage(location.pathname) && innerWidth >= 1312) {
      const mini = document.documentElement.classList.toggle("guide-mini");
      localStorage.setItem("guide-mini", mini ? "1" : "0");
    } else setDrawerAt((at) => (at === location.pathname ? null : location.pathname));
  }, []);

  return <ShellContext.Provider value={{ drawer, setDrawer, toggleGuide, noGuide }}>{children}</ShellContext.Provider>;
}

export function Content({ children }: { children: React.ReactNode }) {
  const { noGuide } = useShell();
  return (
    <div id="content" className={`pt-14 ${noGuide ? "" : "has-guide"}`}>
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
