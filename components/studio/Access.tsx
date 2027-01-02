"use client";

import { createContext, useContext } from "react";
import type { Level } from "@/lib/featureTypes";
import { type Ability, can, type Role } from "@/lib/roles";

const RoleContext = createContext<Role | null>(null);
const LevelContext = createContext<Level>("standard");

export default function AccessProvider({ role, level, children }: { role: Role | null; level: Level; children: React.ReactNode }) {
  return (
    <RoleContext value={role}>
      <LevelContext value={level}>{children}</LevelContext>
    </RoleContext>
  );
}

export const useRole = () => useContext(RoleContext);
export const useLevel = () => useContext(LevelContext);
export const useCan = (ability: Ability) => can(useRole(), ability);

export function Only({ ability = "edit", children }: { ability?: Ability; children: React.ReactNode }) {
  return useCan(ability) ? children : null;
}

export function ReadOnly({ children }: { children: React.ReactNode }) {
  return (
    <fieldset disabled={!useCan("edit")} className="contents [&:disabled_button]:opacity-50">
      {children}
    </fieldset>
  );
}
