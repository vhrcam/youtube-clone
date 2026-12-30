"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { sendFeedback } from "@/lib/actions/feedback";
import { HELP, type HelpArticle, POPULAR } from "@/lib/help";
import { openFeedback } from "./FeedbackPanel";

export const openHelp = () => window.dispatchEvent(new CustomEvent("yt:help"));
export const openArticle = (id: string) => window.dispatchEvent(new CustomEvent("yt:help", { detail: id }));

function Article({ a }: { a: HelpArticle }) {
  const [voted, setVoted] = useState(false);
  const vote = async (helpful: boolean) => {
    setVoted(true);
    await sendFeedback(`Help article "${a.title}": ${helpful ? "helpful" : "not helpful"}`, location.pathname);
    toast("Thanks for your feedback");
  };
  return (
    <article className="text-sm leading-6">
      <h3 className="text-xl leading-7">{a.title}</h3>
      <p className="mt-3">{a.intro}</p>
      {a.steps && (
        <ol className="mt-3 list-decimal space-y-1 pl-5">
          {a.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
      {a.notes && (
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {a.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex items-center gap-2 border-t border-divider pt-4">
        {voted ? (
          <p className="text-muted">Thanks for your feedback!</p>
        ) : (
          <>
            <span className="flex-1 text-muted">Was this helpful?</span>
            <button onClick={() => vote(true)} className="h-9 rounded-full px-4 font-medium text-blue hover:bg-blue-hover">
              Yes
            </button>
            <button onClick={() => vote(false)} className="h-9 rounded-full px-4 font-medium text-blue hover:bg-blue-hover">
              No
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export default function HelpPanel() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [article, setArticle] = useState<HelpArticle | null>(null);

  useEffect(() => {
    const show = (e: Event) => {
      setQuery("");
      setArticle(HELP.find((a) => a.id === (e as CustomEvent<string>).detail) ?? null);
      setOpen(true);
    };
    window.addEventListener("yt:help", show);
    return () => window.removeEventListener("yt:help", show);
  }, []);

  useEscape(() => setOpen(false), open);

  if (!open) return null;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = terms.length
    ? HELP.filter((a) => {
        const text = [a.title, a.intro, ...(a.steps ?? []), ...(a.notes ?? [])].join(" ").toLowerCase();
        return terms.every((t) => text.includes(t));
      })
    : POPULAR.map((id) => HELP.find((a) => a.id === id)!);

  return (
    <aside role="dialog" aria-label="Help" className="fixed inset-y-0 right-0 z-[2300] flex w-[400px] max-w-full flex-col bg-menu shadow-[0_0_24px_rgba(0,0,0,0.3)]">
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-divider pr-2 pl-3">
        {article ? (
          <button aria-label="Back" onClick={() => setArticle(null)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="back" />
          </button>
        ) : (
          <span className="w-3" />
        )}
        <h2 className="flex-1 text-[22px] leading-7">Help</h2>
        <button aria-label="Close" onClick={() => setOpen(false)} className="flex size-10 items-center justify-center rounded-full hover:bg-hover">
          <Icon name="close" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {article ? (
          <Article key={article.id} a={article} />
        ) : (
          <>
            <label className="flex h-10 items-center gap-3 rounded-full border border-divider px-4 focus-within:border-blue">
              <Icon name="search" size={20} className="text-muted" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search Help" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </label>
            <h3 className="mt-6 text-base font-medium">{terms.length ? "Results" : "Popular help resources"}</h3>
            {list.length ? (
              <ul className="mt-2">
                {list.map((a) => (
                  <li key={a.id}>
                    <button onClick={() => setArticle(a)} className="flex w-full items-center gap-4 rounded-lg px-2 py-3 text-left text-sm hover:bg-hover">
                      <Icon name="help" className="shrink-0 text-muted" />
                      {a.title}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted">No help articles match &quot;{query}&quot;.</p>
            )}
            <h3 className="mt-6 text-base font-medium">Need more help?</h3>
            <button
              onClick={() => {
                setOpen(false);
                openFeedback();
              }}
              className="mt-2 flex w-full items-center gap-4 rounded-lg px-2 py-3 text-left text-sm hover:bg-hover"
            >
              <Icon name="feedback" className="shrink-0 text-muted" />
              Send feedback
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
