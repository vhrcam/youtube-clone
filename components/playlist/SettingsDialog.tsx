"use client";

import { type ReactNode, useCallback, useState } from "react";
import { Icon } from "@/components/icons";
import { MenuPanel, useDismiss } from "@/components/Menu";
import { ChevronDownIcon } from "@/components/watch/icons";
import Modal from "@/components/watch/Modal";
import type { Visibility, Voting } from "@/lib/playlists";
import { PlaylistIcon } from "./icons";
import { textError, VIS } from "./labels";

const VOTING: Record<Voting, string> = { everyone: "Everyone", collaborators: "Collaborators only", off: "Off" };
const LABEL = "block text-xs leading-4 text-[#909090] group-focus-within:text-text dark:text-[#717171]";
const ERROR = "mt-1 block text-xs leading-[18px] text-[#d32f2f] dark:text-[#ff4e45]";
const FIELD = "block w-full border-b border-muted bg-transparent pt-1 pb-1.5 outline-none focus:border-text focus:shadow-[0_1px_0_0_var(--text)]";

export type Settings = { title: string; description: string; visibility: Visibility; voting: Voting | null };

function Dropdown<T extends string>({
  label,
  value,
  options,
  open,
  setOpen,
  disabled = false,
  onPick,
}: {
  label: string;
  value: T;
  options: { key: T; label: string; row: ReactNode; height: number }[];
  open: boolean;
  setOpen: (open: boolean) => void;
  disabled?: boolean;
  onPick: (value: T) => void;
}) {
  const [at, setAt] = useState({ left: 0, top: 0, width: 0 });
  const close = useCallback(() => setOpen(false), [setOpen]);
  const ref = useDismiss<HTMLDivElement>(open, close);
  return (
    <div ref={ref} className="group">
      <span className={LABEL}>{label}</span>
      <button
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={(e) => {
          const { left, top, width } = e.currentTarget.getBoundingClientRect();
          const height = options.reduce((sum, o) => sum + o.height, 24);
          setAt({ left, width, top: Math.max(8, Math.min(top, innerHeight - height)) });
          setOpen(!open);
        }}
        className={`${FIELD} flex items-center text-left text-sm leading-5 ${disabled ? "cursor-default text-[#909090] dark:text-[#717171]" : ""}`}
      >
        <span className="flex-1">{options.find((o) => o.key === value)?.label}</span>
        <ChevronDownIcon className="size-6" />
      </button>
      {open && (
        <div className="fixed z-[2400]" style={at}>
          <MenuPanel className="w-full">
            {options.map((o) => (
              <button
                key={o.key}
                role="menuitemradio"
                aria-checked={o.key === value}
                style={{ height: o.height }}
                onClick={() => {
                  setOpen(false);
                  onPick(o.key);
                }}
                className={`flex w-full items-center px-4 text-left text-sm hover:bg-hover ${o.key === value ? "bg-chip" : ""}`}
              >
                {o.row}
              </button>
            ))}
          </MenuPanel>
        </div>
      )}
    </div>
  );
}

export default function SettingsDialog({
  playlist,
  thumbnail,
  collaborative,
  covered,
  onCollaborate,
  onSave,
  onClose,
}: {
  playlist: Settings;
  thumbnail: string | null;
  collaborative: boolean;
  covered: boolean;
  onCollaborate: () => void;
  onSave: (patch: Partial<Settings>) => Promise<unknown>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description);
  const [visibility, setVisibility] = useState(playlist.visibility);
  const [voting, setVoting] = useState(playlist.voting);
  const [menu, setMenu] = useState<"visibility" | "voting" | null>(null);
  const [busy, setBusy] = useState(false);
  const isPrivate = visibility === "private";
  const errors = [textError("title", title), textError("description", description)];
  const openVisibility = useCallback((open: boolean) => setMenu(open ? "visibility" : null), []);
  const openVoting = useCallback((open: boolean) => setMenu(open ? "voting" : null), []);

  const close = () => {
    if (covered) return;
    if (menu) setMenu(null);
    else onClose();
  };

  const save = async () => {
    const patch: Partial<Settings> = {};
    if (title.trim() !== playlist.title) patch.title = title;
    if (description.trim() !== playlist.description) patch.description = description;
    if (visibility !== playlist.visibility) patch.visibility = visibility;
    if (voting && voting !== playlist.voting) patch.voting = voting;
    if (!Object.keys(patch).length) return onClose();
    setBusy(true);
    await onSave(patch);
    setBusy(false);
  };

  return (
    <Modal label="Edit playlist" onClose={close} className="flex w-[408px] flex-col">
      <div className="flex items-center justify-between pt-5 pr-4 pb-4 pl-6">
        <h2 className="text-xl leading-7 font-semibold">Edit playlist</h2>
        <button aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-hover active:bg-press">
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 overflow-y-auto px-6">
        <div className="mb-9 grid aspect-video place-items-center overflow-hidden rounded-xl bg-chip text-muted">
          {thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbnail} alt="" className="size-full object-cover" />
          ) : (
            <Icon name="playlists" size={40} />
          )}
        </div>
        <label className="group mb-8 block">
          <span className={LABEL}>Title</span>
          <input value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={`${FIELD} text-base leading-6`} />
          {errors[0] && <span className={ERROR}>{errors[0]}</span>}
        </label>
        <label className="group mb-8 block">
          <span className={LABEL}>Description</span>
          <textarea
            value={description}
            maxLength={5000}
            rows={1}
            onChange={(e) => setDescription(e.target.value)}
            className={`${FIELD} max-h-[125px] resize-none text-base leading-6 [field-sizing:content]`}
          />
          {errors[1] && <span className={ERROR}>{errors[1]}</span>}
        </label>
        <div className="mb-8">
          <Dropdown
            label="Visibility"
            value={visibility}
            open={menu === "visibility"}
            setOpen={openVisibility}
            onPick={setVisibility}
            options={(Object.keys(VIS) as Visibility[]).map((key) => ({
              key,
              label: VIS[key].label,
              height: 56,
              row: (
                <>
                  <Icon name={VIS[key].icon} className="mr-4 shrink-0" />
                  <span>
                    <span className="block leading-5">{VIS[key].label}</span>
                    <span className="block text-xs leading-[18px] text-muted">{VIS[key].text}</span>
                  </span>
                </>
              ),
            }))}
          />
        </div>
        <Dropdown
          label="Voting"
          value={voting ?? (collaborative ? "collaborators" : "off")}
          open={menu === "voting"}
          setOpen={openVoting}
          disabled={isPrivate}
          onPick={setVoting}
          options={(Object.keys(VOTING) as Voting[]).map((key) => ({ key, label: VOTING[key], height: 40, row: VOTING[key] }))}
        />
        <button
          disabled={isPrivate}
          onClick={onCollaborate}
          className="my-2.5 -ml-3 flex h-9 items-center gap-1.5 rounded-full pr-4 pl-3 text-sm font-medium enabled:hover:bg-hover enabled:active:bg-press disabled:cursor-default disabled:text-[#909090] dark:disabled:text-[#717171]"
        >
          <PlaylistIcon name="personAdd" />
          Collaborate
        </button>
      </div>
      <div className="flex justify-end px-6 pt-2 pb-4">
        <button disabled={busy || !title.trim() || errors.some(Boolean)} onClick={save} className="h-9 rounded-full bg-cta px-4 text-sm font-medium text-cta-text disabled:bg-chip disabled:text-muted">
          Save
        </button>
      </div>
    </Modal>
  );
}
