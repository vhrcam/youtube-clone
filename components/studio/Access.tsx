"use client";

import { createContext, useContext } from "react";
import { type Ability, can, type Role } from "@/lib/roles";

const RoleContext = createContext<Role | null>(null);

export default function AccessProvider({ role, children }: { role: Role | null; children: React.ReactNode }) {
  return <RoleContext value={role}>{children}</RoleContext>;
}

export const useRole = () => useContext(RoleContext);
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
