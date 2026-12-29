import { useEffect } from "react";

export default function useTitleCount(count: number) {
  useEffect(() => {
    const apply = () => {
      const plain = document.title.replace(/^\(\d+\) /, "");
      const next = count > 0 && plain ? `(${count}) ${plain}` : plain;
      if (document.title !== next) document.title = next;
    };
    apply();
    const watcher = new MutationObserver(apply);
    watcher.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watcher.disconnect();
  }, [count]);
}
