"use server";

import { getChannel } from "../channels";
import { acceptInvite, collaboration, collaborators, invite, leave, removeCollaborators } from "../collabs";
import { viewer } from "../session";
import { ownedVideo } from "../studio";
import { subscription } from "../subscriptions";
import { getVideo } from "../videos";

async function mine(videoId: string) {
  const me = await viewer();
  if (!me || !(await ownedVideo(videoId, me.id))) throw new Error("Video not found");
}

export async function loadCollaboration(videoId: string) {
  const me = await viewer();
  return me?.channel ? collaboration(String(videoId), me.channel.id) : null;
}

export async function inviteCollaborator(videoId: string, channelId: string, analytics: boolean) {
  await mine(videoId);
  const made = await invite(videoId, String(channelId), Boolean(analytics));
  return "error" in made ? made : { id: made.id, list: await collaborators(videoId) };
}

export async function saveCollaborators(videoId: string, removed: string[]) {
  await mine(videoId);
  await removeCollaborators(videoId, removed.map(String).slice(0, 50));
  return collaborators(videoId);
}

export async function acceptCollaboration(id: string) {
  const me = await viewer();
  if (!me?.channel) return { error: "Sign in to accept this invitation" };
  return acceptInvite(String(id), me.channel.id);
}

export async function leaveCollaboration(videoId: string) {
  const me = await viewer();
  if (me?.channel) await leave(String(videoId), me.channel.id);
}

export async function videoChannels(videoId: string) {
  const me = await viewer();
  const video = await getVideo(String(videoId), me?.id);
  if (!video) return null;
  const channels = await Promise.all(
    [video.channel, ...(video.collaborators ?? [])].map(async (c) => {
      const [info, notify] = await Promise.all([getChannel(c.id), subscription(me?.id, c.id)]);
      return { ...c, subscribers: info?.subscriberCount ?? 0, notify, own: c.id === me?.channel?.id };
    }),
  );
  return { signedIn: Boolean(me), channels };
}
