export const ROLES = {
  owner: { label: "Owner", text: "Can do everything, including deleting the channel" },
  manager: { label: "Manager", text: "Can edit everything and manage permissions, but can't delete the channel" },
  editor: { label: "Editor", text: "Can edit everything, but can't manage permissions, or delete the channel or published content" },
  editor_limited: { label: "Editor (limited)", text: "Same as Editor, but can't access revenue data" },
  subtitles: { label: "Subtitle editor", text: "Can only add, edit, publish and delete subtitles" },
  viewer: { label: "Viewer", text: "Can view everything, but can't edit" },
  viewer_limited: { label: "Viewer (limited)", text: "Same as Viewer, but can't access revenue data" },
} as const;

export type Role = keyof typeof ROLES;
export type Ability = "view" | "revenue" | "edit" | "subtitles" | "manage" | "own";

const GRANTS: Record<Role, Ability[]> = {
  owner: ["view", "revenue", "edit", "subtitles", "manage", "own"],
  manager: ["view", "revenue", "edit", "subtitles", "manage"],
  editor: ["view", "revenue", "edit", "subtitles"],
  editor_limited: ["view", "edit", "subtitles"],
  subtitles: ["subtitles"],
  viewer: ["view", "revenue"],
  viewer_limited: ["view"],
};

export const INVITABLE: Role[] = (Object.keys(ROLES) as Role[]).filter((r) => r !== "owner");

export const can = (role: Role | null | undefined, ability: Ability) => Boolean(role && GRANTS[role]?.includes(ability));
