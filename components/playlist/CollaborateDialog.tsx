"use client";

import { useState } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { useOrigin } from "@/components/useOrigin";
import Modal, { CloseButton } from "@/components/watch/Modal";
import { dropCollaborator, setCollaboration, setNewCollaborators } from "@/lib/actions/playlists";
import type { Collab, Person, Visibility } from "@/lib/playlists";

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-blue" : "bg-chip-hover"}`}>
      <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

function Setting({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 px-6 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-base">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}

export default function CollaborateDialog({
  playlist,
  owner,
  collab,
  own,
  onClose,
}: {
  playlist: { id: string; dbId: string; title: string; visibility: Visibility };
  owner: Person;
  collab: Collab;
  own: boolean;
  onClose: (changed: boolean, collab: Collab) => void;
}) {
  const origin = useOrigin();
  const [token, setToken] = useState(collab.token);
  const [open, setOpen] = useState(collab.open);
  const [people, setPeople] = useState(collab.people);
  const [changed, setChanged] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const on = own ? token != null : collab.on;
  const link = token ? `${origin}/playlist?list=${playlist.id}&jct=${token}` : "";
  const close = () => onClose(changed, { ...collab, on, open, token, people });

  const turn = async (next: boolean) => {
    if (next && playlist.visibility === "private" && !confirm) return setConfirm(true);
    setConfirm(false);
    const result = await setCollaboration(playlist.dbId, next);
    if (!result) return toast("Something went wrong");
    setToken(result.token);
    setChanged(true);
    if (next) setOpen(true);
    else setPeople([]);
  };

  const toggleOpen = async () => {
    setOpen(!open);
    if (!(await setNewCollaborators(playlist.dbId, !open))) {
      setOpen(open);
      return toast("Something went wrong");
    }
    setChanged(true);
  };

  const remove = async (person: Person) => {
    setPeople((list) => list.filter((p) => p.userId !== person.userId));
    if (!(await dropCollaborator(playlist.dbId, person.userId))) return toast("Something went wrong");
    setChanged(true);
    toast(`Removed ${person.name}`);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link).catch(() => {});
    toast("Link copied to clipboard");
  };

  return (
    <Modal label={own ? "Collaborate" : "Collaborators"} onClose={close} className="w-[480px] overflow-y-auto">
      <h2 className="px-6 pt-6 pb-2 text-xl font-bold">{own ? "Collaborate" : "Collaborators"}</h2>
      <CloseButton onClick={close} />
      {confirm ? (
        <>
          <p className="px-6 pt-2 text-sm text-muted">
            {`Collaborators can only join playlists that are public or unlisted. ${playlist.title} will change from private to unlisted, so anyone with the link can view it.`}
          </p>
          <div className="flex justify-end gap-2 px-6 pt-6 pb-4">
            <button onClick={() => setConfirm(false)} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
              Cancel
            </button>
            <button onClick={() => turn(true)} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
              Make unlisted
            </button>
          </div>
        </>
      ) : (
        <>
          {own && (
            <Setting title="Collaborate" text="Collaborators can add videos to this playlist">
              <Switch on={on} label="Collaborate" onClick={() => turn(!on)} />
            </Setting>
          )}
          {own && on && (
            <>
              <div className="px-6 py-3">
                <p className="text-base">Invite collaborators</p>
                <p className="text-sm text-muted">Share this link with the people you want to add videos</p>
                <div className="mt-3 flex items-center rounded-xl border border-black/20 py-2 pr-2 pl-4 dark:border-white/20">
                  <input readOnly value={link} aria-label="Invite link" className="min-w-0 flex-1 bg-transparent text-sm outline-none" onFocus={(e) => e.currentTarget.select()} />
                  <button onClick={copy} className="ml-2 h-10 shrink-0 rounded-full border border-black/20 px-[15px] text-sm font-medium hover:bg-hover active:bg-press dark:border-white/20">
                    Copy
                  </button>
                </div>
              </div>
              <Setting title="Allow new collaborators" text="Turn off to stop new people from joining with the link">
                <Switch on={open} label="Allow new collaborators" onClick={toggleOpen} />
              </Setting>
            </>
          )}
          {on && (
            <div className="mt-2 border-t border-divider px-6 pt-4">
              <p className="text-base font-medium">Collaborators</p>
              <ul className="mt-1">
                <li className="flex items-center gap-3 py-2">
                  <Avatar src={owner.avatar} name={owner.name} size={36} />
                  <span translate="no" className="min-w-0 flex-1 truncate text-sm">{owner.name}</span>
                  <span className="text-xs text-muted">Owner</span>
                </li>
                {people.map((person) => (
                  <li key={person.userId} className="flex items-center gap-3 py-2">
                    <Avatar src={person.avatar} name={person.name} size={36} />
                    <span translate="no" className="min-w-0 flex-1 truncate text-sm">{person.name}</span>
                    {own && (
                      <button aria-label={`Remove collaborator ${person.name}`} title="Remove collaborator" onClick={() => remove(person)} className="grid size-9 place-items-center rounded-full hover:bg-hover active:bg-press">
                        <Icon name="personRemove" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {!people.length && <p className="pb-2 text-sm text-muted">No one has joined yet</p>}
            </div>
          )}
          <div className="flex justify-end px-6 pt-4 pb-4">
            <button onClick={close} className="h-9 rounded-full px-4 text-sm font-medium text-blue hover:bg-blue-hover">
              Done
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
