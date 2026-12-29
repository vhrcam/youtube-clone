"use server";

import { access, DENIED } from "../access";
import { actAs } from "../auth";
import { answerInvite, channelMembers, inviteMember, leaveChannel, removeMember, setMemberRole } from "../members";
import { can, type Role } from "../roles";
import { viewer } from "../session";

export async function loadPermissions() {
  const me = await viewer();
  if (!me?.studio) return null;
  const { channel, role } = me.studio;
  return { role, channel: channel.name, members: can(role, "manage") ? await channelMembers(channel.id, me.loginId, Date.now()) : null };
}

export async function sendInvite(email: string, role: Role) {
  const me = await access("manage");
  return me ? inviteMember(me.channel.id, String(email), role) : { error: DENIED };
}

export async function changeRole(id: string, role: Role) {
  const me = await access("manage");
  if (me) await setMemberRole(me.channel.id, String(id), role);
}

export async function removeAccess(id: string) {
  const me = await access("manage");
  if (me) await removeMember(me.channel.id, String(id));
}

export async function leaveStudioChannel() {
  const me = await viewer();
  if (me?.studio && me.studio.role !== "owner") await leaveChannel(me.studio.channel.id, me.id);
}

export async function answerChannelInvite(id: string, accept: boolean) {
  const me = await viewer();
  const channel = me && (await answerInvite(String(id), { id: me.loginId, email: me.email }, Boolean(accept)));
  if (!channel) return { error: "This invitation isn't available anymore" };
  if (accept) await actAs(channel.id);
  return { ok: true as const };
}
