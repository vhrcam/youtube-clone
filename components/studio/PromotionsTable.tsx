"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { changePromotion } from "@/lib/actions/promotions";
import { type Goal, GOALS } from "@/lib/adTypes";
import { formatDate } from "@/lib/format";
import type { PromotableVideo, Promotion, PromotionStatus } from "@/lib/promotions";
import { formatMoney } from "@/lib/supers";
import { useCan } from "./Access";
import usePages from "./Pager";
import PromoteDialog from "./PromoteDialog";
import { primary, secondary } from "./styles";

const STATUS: Record<PromotionStatus, [label: string, dot: string]> = {
  active: ["Active", "bg-[#2ba640]"],
  paused: ["Paused", "bg-[#f9ab00]"],
  ended: ["Ended", "bg-muted"],
};

function Status({ promotion }: { promotion: Promotion }) {
  const router = useRouter();
  const canEdit = useCan("edit");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const [label, dot] = STATUS[promotion.status];
  const change = (status: PromotionStatus, message: string) => {
    close();
    start(async () => {
      await changePromotion(promotion.id, status);
      toast(message);
      router.refresh();
    });
  };
  const text = (
    <>
      <span className={`size-2 rounded-full ${dot}`} />
      {label}
    </>
  );
  if (!canEdit || promotion.status === "ended") return <span className="flex items-center gap-2">{text}</span>;
  return (
    <div ref={ref} className="relative w-fit">
      <button disabled={pending} onClick={() => setOpen(!open)} className="-ml-2 flex h-8 items-center gap-2 rounded-lg px-2 hover:bg-hover disabled:opacity-50">
        {text}
        <Icon name="chevronDown" size={18} className="text-muted" />
      </button>
      {open && (
        <MenuPanel className="top-9 left-0 w-max min-w-[180px]">
          {promotion.status === "active" ? (
            <MenuItem icon={<Icon name="pause" />} onClick={() => change("paused", "Promotion paused")}>
              Pause promotion
            </MenuItem>
          ) : (
            <MenuItem icon={<Icon name="playSmall" />} onClick={() => change("active", "Promotion is active again")}>
              Active
            </MenuItem>
          )}
          <MenuItem icon={<Icon name="close" />} onClick={() => change("ended", "Promotion ended. Your unused budget was refunded")}>
            End promotion
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

type Dialog = { from?: Promotion; editing?: boolean; videoId?: string };

export default function PromotionsTable({
  promotions,
  videos,
  channel,
  costs,
  now,
  promote,
}: {
  promotions: Promotion[];
  videos: PromotableVideo[];
  channel: { name: string; avatar: string | null };
  costs: Record<Goal, number>;
  now: number;
  promote?: string;
}) {
  const canEdit = useCan("edit");
  const [dialog, setDialog] = useState<Dialog | null>(canEdit && promote && videos.some((v) => v.id === promote) ? { videoId: promote } : null);
  const { shown, pager } = usePages(promotions);
  const close = () => {
    setDialog(null);
    if (promote) window.history.replaceState(null, "", "/studio/content?tab=promotions");
  };
  const create = () => (videos.length ? setDialog({}) : toast("Publish a video that's at least 10 seconds long first"));
  const number = (n: number) => n.toLocaleString("en-US");
  const visits = promotions.some((p) => p.goal === "visits");
  const head = "w-[100px] text-right font-medium";
  const cell = "text-right";

  return (
    <>
      {promotions.length ? (
        <>
          {canEdit && (
            <div className="flex justify-end py-3">
              <button onClick={create} className={primary}>
                New promotion
              </button>
            </div>
          )}
          <div className="-mx-8 overflow-x-auto border-t border-studio-border">
            <table className="w-full min-w-[1060px] border-collapse text-left text-sm">
              <thead>
                <tr className="h-12 border-b border-studio-border text-xs text-muted">
                  <th className="pl-8 font-medium">Promotion</th>
                  <th className="w-28 font-medium">Status</th>
                  <th className="w-24 text-right font-medium">Cost</th>
                  <th className={head}>Impressions</th>
                  <th className={head}>Views</th>
                  <th className={head}>Subscribers</th>
                  {visits && <th className={head}>Website visits</th>}
                  <th className={head}>Engagement</th>
                  <th className="w-44 pr-8" />
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id} className="h-[92px] border-b border-studio-border hover:bg-chip/50">
                    <td className="py-3 pl-8">
                      <button disabled={!canEdit} onClick={() => setDialog({ from: p, editing: true })} className="flex items-center gap-4 text-left">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.thumbnail} alt="" className="h-[68px] w-[120px] shrink-0 rounded bg-black object-cover" />
                        <span>
                          <span className={`line-clamp-1 ${canEdit ? "hover:underline" : ""}`}>{p.headline}</span>
                          <span className="block text-xs text-muted">{GOALS[p.goal].label}</span>
                          <span className="block text-xs whitespace-nowrap text-muted">
                            {formatDate(p.startsAt)} – {formatDate(p.endsAt)}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td>
                      <Status promotion={p} />
                    </td>
                    <td className={cell}>
                      {formatMoney(p.spent)}
                      <span className="block text-xs text-muted">of {formatMoney(p.budget)}</span>
                    </td>
                    <td className={cell}>{number(p.impressions)}</td>
                    <td className={cell}>{number(p.views)}</td>
                    <td className={cell}>{number(p.subscribers)}</td>
                    {visits && <td className={cell}>{p.goal === "visits" ? number(p.visits) : "–"}</td>}
                    <td className={cell}>{number(p.engagement)}</td>
                    <td className="pr-8 text-right">
                      {!canEdit ? null : p.status === "active" ? (
                        <button onClick={() => setDialog({ from: p, editing: true })} className={secondary}>
                          Details
                        </button>
                      ) : (
                        <button onClick={() => setDialog({ from: p })} className={secondary}>
                          Promote again
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pager}
        </>
      ) : (
        <div className="flex flex-col items-center py-20 text-center">
          <Icon name="trending" size={96} className="text-muted" />
          <h2 className="mt-6 text-lg font-bold">Reach more people with a promotion</h2>
          <p className="mt-2 max-w-[440px] text-sm text-muted">Turn a video into an ad that runs on Home, in search, before other videos and between Shorts. You choose the goal, the audience and the budget.</p>
          {canEdit && (
            <button onClick={create} className={`${primary} mt-6`}>
              Get started
            </button>
          )}
        </div>
      )}
      {dialog && <PromoteDialog videos={videos} channel={channel} costs={costs} now={now} {...dialog} onClose={close} />}
    </>
  );
}
