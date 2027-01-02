"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import type { PickChannel } from "@/lib/actions/endscreens";
import { updateChannel } from "@/lib/actions/channel";
import { saveHomeTab } from "@/lib/actions/homeTab";
import type { HomeLayout } from "@/lib/channelHome";
import { primary, secondary, tab, tabs } from "../styles";
import type { BannerChoice } from "./BannerVideoPick";
import HomeTab, { type HomeOptions } from "./HomeTab";
import type { Picked } from "./ImagePick";
import ProfileTab, { type Images, type Profile } from "./ProfileTab";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export default function Customize({ active, profile, layout, options, bannerVideos, channels }: { active: "profile" | "home"; profile: Profile; layout: HomeLayout; options: HomeOptions; bannerVideos: BannerChoice[]; channels: PickChannel[] }) {
  const router = useRouter();
  const [p, setP] = useState(profile);
  const [images, setImages] = useState<Images>({});
  const [home, setHome] = useState(layout);
  const [handleError, setHandleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const profileChanged = !same(p, profile) || Object.keys(images).length > 0;
  const homeChanged = !same(home, layout);
  const dirty = profileChanged || homeChanged;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const saveProfile = () => {
    const form = new FormData();
    form.set("name", p.name);
    form.set("handle", p.handle);
    form.set("pronouns", p.pronouns.join("/"));
    form.set("pronouns_who", p.pronounsWho);
    form.set("description", p.description);
    form.set("language", p.language);
    form.set("translations", JSON.stringify(p.translations));
    form.set("email", p.email);
    form.set("links", JSON.stringify(p.links));
    form.set("banner_video", JSON.stringify(p.bannerVideo));
    form.set("watermark_mode", p.watermarkMode);
    form.set("watermark_start", String(p.watermarkStart));
    form.set("show_collabs", p.showCollabs ? "1" : "0");
    for (const [kind, image] of Object.entries(images) as [string, Picked | null][])
      if (image) form.set(kind, image.file, kind);
      else form.set(`remove_${kind}`, "1");
    return updateChannel(form);
  };

  const publish = async () => {
    setSaving(true);
    const saved = profileChanged ? await saveProfile() : { ok: true as const };
    const result = "ok" in saved && homeChanged ? await saveHomeTab(home) : saved;
    setSaving(false);
    if (!("ok" in result)) return toast(result.error ?? "Couldn't publish your changes");
    toast("Changes published");
    router.refresh();
  };

  const cancel = () => {
    setP(profile);
    setImages({});
    setHome(layout);
    setHandleError(null);
  };

  return (
    <div className="px-8 pt-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[32px] leading-10 font-bold">Channel customization</h1>
        <div className="flex gap-2">
          <Link href={`/@${profile.handle}`} className={secondary}>
            View channel
          </Link>
          <button disabled={!dirty} onClick={cancel} className={secondary}>
            Cancel
          </button>
          <button disabled={!dirty || saving || Boolean(handleError)} onClick={publish} className={primary}>
            Publish
          </button>
        </div>
      </div>
      <nav className={`${tabs} mt-4`}>
        <Link href="/studio/customization" className={tab(active === "profile")}>
          Profile
        </Link>
        <Link href="/studio/customization?tab=home" className={tab(active === "home")}>
          Home tab
        </Link>
      </nav>
      <div className="max-w-[876px]">
        {active === "profile" ? (
          <ProfileTab
            value={p}
            saved={profile}
            images={images}
            bannerVideos={bannerVideos}
            handleError={handleError}
            onChange={(patch) => setP((v) => ({ ...v, ...patch }))}
            onImage={(kind, image) => setImages((v) => ({ ...v, [kind]: image }))}
            onHandleError={setHandleError}
          />
        ) : (
          <HomeTab value={home} options={options} channels={channels} onChange={setHome} />
        )}
      </div>
    </div>
  );
}
