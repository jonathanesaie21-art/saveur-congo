import type { Role } from "@/lib/contracts";
import { prisma } from "@/server/db";
import { planUserChange, type UserPatch, type UserView } from "./users";

type Actor = { id: string; name: string; role: Role };

export type UpdateOutcome =
  | { kind: "ok"; user: UserView }
  | { kind: "not_found" }
  | {
      kind: "refused";
      reason: "empty" | "admin_protected" | "admin_unique";
      message: string;
    }
  | { kind: "conflict"; message: string };

const SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  enabled: true,
} as const;

/** Administrateur en premier, puis par nom. */
export async function listUsers(): Promise<UserView[]> {
  const users = await prisma.user.findMany({
    select: SELECT,
    orderBy: { name: "asc" },
  });
  return users.sort(
    (a, b) =>
      Number(b.role === "ADMINISTRATEUR") - Number(a.role === "ADMINISTRATEUR"),
  );
}

export async function updateUser(
  id: string,
  patch: UserPatch,
  actor: Actor,
): Promise<UpdateOutcome> {
  const current = await prisma.user.findUnique({
    where: { id },
    select: SELECT,
  });
  if (!current) return { kind: "not_found" };

  const plan = planUserChange(current, patch);
  if (!plan.ok)
    return { kind: "refused", reason: plan.reason, message: plan.message };
  if (plan.entries.length === 0) return { kind: "ok", user: current }; // rien à changer

  const done = await prisma.$transaction(async (tx) => {
    // Verrou : le compte ne doit pas avoir changé depuis la lecture.
    const { count } = await tx.user.updateMany({
      where: { id, role: current.role, enabled: current.enabled },
      data: plan.data,
    });
    if (count === 0) return false;
    for (const entry of plan.entries)
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: entry.action,
          targetType: "User",
          targetId: current.id,
          targetLabel: `${current.name} · ${current.email}`,
          before: entry.before,
          after: entry.after,
        },
      });
    return true;
  });
  if (!done)
    return {
      kind: "conflict",
      message: "Ce compte vient d'être modifié. Actualisez la page.",
    };

  return { kind: "ok", user: { ...current, ...plan.data } };
}
