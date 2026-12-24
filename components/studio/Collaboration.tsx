"use client";

import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { MenuItem, MenuPanel, useDismiss } from "@/components/Menu";
import { toast } from "@/components/Toast";
import { inviteCollaborator, leaveCollaboration, loadCollaboration, saveCollaborators } from "@/lib/actions/collabs";
import type { PickChannel } from "@/lib/actions/endscreens";
import type { Collaboration, Collaborator } from "@/lib/collabs";
import { formatDate } from "@/lib/format";
import { ChannelPicker } from "./EditorParts";

const textButton = "h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover disabled:text-muted disabled:hover:bg-transparent";
const blueButton = "h-9 rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase disabled:bg-chip disabled:text-muted";

const inviteLink = (id: string) => `${location.origin}/collab/${id}`;

function copyLink(id: string) {
  navigator.clipboard?.writeText(inviteLink(id));
  toast("Link copied to clipboard");
}

const STATUS: Record<Collaborator["state"], (c: Collaborator) => string> = {
  active: (c) => `@${c.channel.handle}${c.analytics ? " • Can view analytics" : ""}`,
  pending: (c) => `Invited • Link expires ${formatDate(c.expiresAt)}`,
  expired: () => "Invitation expired",
};

function Dialog({ title, wide = true, onClose, children, actions }: { title: string; wide?: boolean; onClose: () => void; children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-scrim p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className={`flex max-h-full max-w-full flex-col rounded-lg bg-studio-card ${wide ? "w-[560px]" : "w-[440px]"}`}>
        <div className="flex items-center justify-between gap-4 pt-4 pr-3 pl-6">
          <h2 className="text-xl font-medium">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>
        <div className="px-6 pt-3 pb-2">{children}</div>
        <div className="flex justify-end gap-2 px-6 py-4">{actions}</div>
      </div>
    </div>
  );
}

function InviteDialog({ videoId, onChange, onClose }: { videoId: string; onChange: (list: Collaborator[]) => void; onClose: () => void }) {
  const [channel, setChannel] = useState<PickChannel | null>(null);
  const [analytics, setAnalytics] = useState(false);
  const [made, setMade] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!channel) return;
    setBusy(true);
    const result = await inviteCollaborator(videoId, channel.id, analytics);
    setBusy(false);
    if ("error" in result) return toast(result.error);
    onChange(result.list);
    setMade(result.id);
  };

  const another = () => {
    setChannel(null);
    setAnalytics(false);
    setMade(null);
  };

  if (made && channel) {
    return (
      <Dialog
        title={`Invite ${channel.name}`}
        onClose={onClose}
        actions={
          <>
            <button type="button" onClick={another} className={textButton}>
              Invite another
            </button>
            <button type="button" onClick={onClose} className={blueButton}>
              Done
            </button>
          </>
        }
      >
        <p className="text-[15px]">Send this link to {channel.name}. They need to open it while signed in to @{channel.handle}.</p>
        <div className="mt-4 flex items-center gap-2 rounded border border-studio-border py-1 pr-1 pl-3">
          <span className="min-w-0 flex-1 truncate text-[15px]">{inviteLink(made)}</span>
          <button type="button" onClick={() => copyLink(made)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
            Copy
          </button>
        </div>
        <p className="mt-3 text-[13px] text-muted">The link works once your video is uploaded and expires after 14 days.</p>
      </Dialog>
    );
  }

  return (
    <Dialog
      title="Invite a collaborator"
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={textButton}>
            Cancel
          </button>
          <button type="button" disabled={!channel || busy} onClick={create} className={blueButton}>
            Create link
          </button>
        </>
      }
    >
      <p className="mb-4 text-[13px] text-muted">Search for a channel by its handle, then send them the link to join your video.</p>
      {channel ? (
        <ul className="rounded border border-studio-border pr-1 pl-3">
          <Person channel={channel} detail={`@${channel.handle}`}>
            <button type="button" onClick={() => setChannel(null)} aria-label="Choose another channel" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover">
              <Icon name="close" />
            </button>
          </Person>
        </ul>
      ) : (
        <ChannelPicker known={[]} onPick={setChannel} />
      )}
      <label className="mt-4 flex cursor-pointer items-start gap-3 text-[15px]">
        <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="mt-0.5 size-[18px] shrink-0 accent-blue" />
        <span>
          Let this channel view analytics for this video
          <span className="block text-[13px] text-muted">Collaborators can&apos;t see revenue</span>
        </span>
      </label>
    </Dialog>
  );
}

function More({ person, onRemove }: { person: Collaborator; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label="More" title="More" onClick={() => setOpen(!open)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
        <Icon name="more" />
      </button>
      {open && (
        <MenuPanel className="top-9 right-0 w-max min-w-[200px]">
          {person.state === "pending" && (
            <MenuItem
              icon={<Icon name="copy" />}
              onClick={() => {
                close();
                copyLink(person.id);
              }}
            >
              Copy link
            </MenuItem>
          )}
          <MenuItem
            icon={<Icon name="personRemove" />}
            onClick={() => {
              close();
              onRemove();
            }}
          >
            Remove collaborator
          </MenuItem>
        </MenuPanel>
      )}
    </div>
  );
}

function Person({ channel, name = channel.name, detail, children }: { channel: PickChannel; name?: string; detail: string; children?: React.ReactNode }) {
  return (
    <li className="flex h-16 items-center gap-3">
      <Avatar src={channel.avatar} name={channel.name} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{name}</span>
        <span className="block truncate text-[13px] text-muted">{detail}</span>
      </span>
      {children}
    </li>
  );
}

export function ManageDialog({ videoId, onChange, onClose }: { videoId: string; onChange?: (list: Collaborator[]) => void; onClose: () => void }) {
  const [data, setData] = useState<Collaboration | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [asking, setAsking] = useState<Collaborator | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadCollaboration(videoId)
      .then(setData)
      .catch(() => {});
  }, [videoId]);

  const own = data?.owner.id === data?.you;
  const list = data?.list.filter((c) => !removed.includes(c.id)) ?? [];

  const save = async () => {
    setBusy(true);
    onChange?.(await saveCollaborators(videoId, removed));
    toast("Changes saved");
    onClose();
  };

  const withdraw = async () => {
    setBusy(true);
    await leaveCollaboration(videoId);
    onChange?.([]);
    toast("You're no longer a collaborator on this video");
    onClose();
  };

  if (asking) {
    return (
      <Dialog
        title={own ? "Remove collaborator?" : "Withdraw from this video?"}
        wide={false}
        onClose={() => setAsking(null)}
        actions={
          <>
            <button type="button" onClick={() => setAsking(null)} className={textButton}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!own) return withdraw();
                setRemoved([...removed, asking.id]);
                setAsking(null);
              }}
              className={blueButton}
            >
              {own ? "Remove" : "Withdraw"}
            </button>
          </>
        }
      >
        <p className="text-[15px] text-muted">
          {own
            ? `${asking.channel.name}'s name comes off the video, and the video leaves their channel page. You'll need to invite them again to add them back.`
            : "Your name comes off the video, and the video leaves your channel page. You'll need a new invitation to join again."}
        </p>
      </Dialog>
    );
  }

  return (
    <Dialog
      title={own ? "Manage collaborators" : "Manage collaboration"}
      onClose={onClose}
      actions={
        own ? (
          <>
            <button type="button" onClick={onClose} className={textButton}>
              Cancel
            </button>
            <button type="button" disabled={!removed.length || busy} onClick={save} className={blueButton}>
              Save
            </button>
          </>
        ) : (
          <button type="button" onClick={onClose} className={blueButton}>
            Done
          </button>
        )
      }
    >
      <ul className={list.length > 5 ? "max-h-[50vh] overflow-y-auto" : ""}>
        {data && <Person channel={data.owner} name={own ? "You" : data.owner.name} detail={`@${data.owner.handle} • Uploaded this video`} />}
        {list.map((c) => (
          <Person key={c.id} channel={c.channel} name={c.channel.id === data?.you ? "You" : c.channel.name} detail={STATUS[c.state](c)}>
            {own ? (
              <More person={c} onRemove={() => setAsking(c)} />
            ) : (
              c.channel.id === data?.you && (
                <button type="button" onClick={() => setAsking(c)} className="h-9 rounded-sm px-3 text-sm font-medium text-blue uppercase hover:bg-blue-hover">
                  Withdraw
                </button>
              )
            )}
          </Person>
        ))}
        {!data && [0, 1].map((i) => <li key={i} className="my-3 h-10 w-60 rounded bg-skeleton" />)}
      </ul>
    </Dialog>
  );
}

export default function CollaborationField({ videoId }: { videoId: string }) {
  const [list, setList] = useState<Collaborator[]>([]);
  const [dialog, setDialog] = useState<"invite" | "manage" | null>(null);

  useEffect(() => {
    loadCollaboration(videoId)
      .then((c) => c && setList(c.list))
      .catch(() => {});
  }, [videoId]);

  const button = "h-9 rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover";
  return (
    <section>
      <h3 className="text-[15px] font-medium">Collaboration</h3>
      <p className="mt-1 text-[13px] text-muted">Invite up to 10 channels. Once they accept, their name and a Subscribe button show on your video.</p>
      {list.length > 0 && (
        <ul className="mt-2">
          {list.map((c) => (
            <Person key={c.id} channel={c.channel} detail={STATUS[c.state](c)} />
          ))}
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setDialog("invite")} className={button}>
          Invite a collaborator
        </button>
        {list.length > 0 && (
          <button type="button" onClick={() => setDialog("manage")} className={button}>
            Manage collaborators
          </button>
        )}
      </div>
      {dialog === "invite" && <InviteDialog videoId={videoId} onChange={setList} onClose={() => setDialog(null)} />}
      {dialog === "manage" && <ManageDialog videoId={videoId} onChange={setList} onClose={() => setDialog(null)} />}
    </section>
  );
}
