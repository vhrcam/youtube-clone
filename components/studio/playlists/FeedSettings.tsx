"use client";

import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { disconnectPodcast } from "@/lib/actions/podcasts";
import type { Visibility } from "@/lib/playlists";
import { Check, Field } from "../DetailsForm";
import Select from "../Select";
import StudioDialog from "../StudioDialog";
import { input, primary, secondary } from "../styles";
import { VISIBILITIES } from "./fields";

type Settings = { episodes: Visibility; paid: boolean };

export default function FeedSettings({ id, url, value, onChange }: { id: string; url: string; value: Settings; onChange: (value: Settings) => void }) {
  const [leaving, setLeaving] = useState(false);
  const [pending, start] = useTransition();
  const close = () => setLeaving(false);
  const disconnect = () =>
    start(async () => {
      const done = await disconnectPodcast(id).catch(() => false);
      toast(done ? "RSS feed disconnected" : "Something went wrong");
      close();
    });
  return (
    <Field title="RSS settings" text="New episodes are added when your RSS feed updates. Changes you make to an episode in YouTube Studio are kept.">
      <div className={`${input} flex items-center gap-4 py-2 pr-2 pl-3`}>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">RSS feed</p>
          <a href={url} target="_blank" rel="noreferrer" className="block truncate text-base text-blue">
            {url.replace(/^https?:\/\//, "")}
          </a>
        </div>
        <button type="button" onClick={() => setLeaving(true)} className={secondary}>
          Disconnect
        </button>
      </div>
      <Select label="Visibility of new episodes" value={value.episodes} options={VISIBILITIES} onChange={(episodes) => onChange({ ...value, episodes })} className="mt-4 max-w-[352px]" />
      <Check checked={value.paid} onChange={(paid) => onChange({ ...value, paid })} label="Most of the episodes from the RSS feed contain branded content" />
      {leaving && (
        <StudioDialog
          title="Disconnect RSS feed?"
          width={480}
          onClose={close}
          actions={
            <>
              <button type="button" onClick={close} className={secondary}>
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={disconnect} className={primary}>
                Disconnect
              </button>
            </>
          }
        >
          <p className="text-sm">New episodes will stop uploading to this podcast. Episodes you already uploaded stay on your channel.</p>
        </StudioDialog>
      )}
    </Field>
  );
}
