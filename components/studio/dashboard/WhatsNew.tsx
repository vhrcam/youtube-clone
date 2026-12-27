"use client";

import { openArticle } from "@/components/shell/HelpPanel";
import { HELP, WHATS_NEW } from "@/lib/help";
import Card from "./Card";

export default function WhatsNew() {
  return (
    <Card title="What's new in Studio">
      <ul className="mt-2 -mb-2 divide-y divide-studio-border">
        {WHATS_NEW.map((id) => (
          <li key={id}>
            <button onClick={() => openArticle(id)} className="w-full py-[18px] text-left text-sm leading-5 hover:underline">
              {HELP.find((a) => a.id === id)!.title}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
