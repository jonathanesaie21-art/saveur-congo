import { z } from "zod";
import { ROLE_LABELS, ROLES, type Role } from "../../lib/contracts";

/**
 * Utilisateurs et rôles (M10, RG12).
 * - Un seul Administrateur (garanti aussi par un index unique partiel en base).
 * - Le rôle Administrateur ne peut être ni attribué, ni retiré, ni suspendu.
 * - Un Rédacteur ou un Modérateur peut changer de rôle (entre ces deux-là), être suspendu et réactivé.
 */

export const ASSIGNABLE_ROLES = [
  "REDACTEUR",
  "MODERATEUR",
] as const satisfies readonly Role[];

export const USER_ACTIONS = {
  role: "Changement de rôle",
  suspend: "Suspension d'accès",
  reactivate: "Réactivation d'accès",
} as const;

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  REDACTEUR:
    "Créer, documenter et modifier les brouillons ; transmettre pour validation.",
  MODERATEUR:
    "Examiner les contributions et signalements ; décider et consulter la traçabilité de modération.",
  ADMINISTRATEUR:
    "Superviser l'ensemble, gérer les accès, les catégories et autoriser la publication.",
};

/** Corps du PATCH : le rôle (valeur du contrat) et/ou l'état de l'accès. La règle métier est vérifiée ensuite. */
export const userPatchSchema = z.strictObject({
  role: z.enum(ROLES).optional(),
  enabled: z.boolean().optional(),
});
export type UserPatch = z.infer<typeof userPatchSchema>;

export const accessLabel = (enabled: boolean) =>
  enabled ? "Accès actif" : "Accès suspendu";

export type AuditEntry = { action: string; before: string; after: string };

export type UserPlan =
  | {
      ok: true;
      data: { role?: Role; enabled?: boolean };
      entries: AuditEntry[];
    }
  | {
      ok: false;
      reason: "empty" | "admin_protected" | "admin_unique";
      message: string;
    };

/** Décide ce qu'on a le droit de changer (fonction pure, donc testable). */
export function planUserChange(
  target: { role: Role; enabled: boolean },
  patch: UserPatch,
): UserPlan {
  if (patch.role === undefined && patch.enabled === undefined)
    return {
      ok: false,
      reason: "empty",
      message: "Aucune modification demandée.",
    };

  if (target.role === "ADMINISTRATEUR")
    return {
      ok: false,
      reason: "admin_protected",
      message: "Le rôle Administrateur ne peut être ni réattribué ni suspendu.",
    };

  if (patch.role === "ADMINISTRATEUR")
    return {
      ok: false,
      reason: "admin_unique",
      message:
        "Il n'existe qu'un seul Administrateur : ce rôle ne peut pas être attribué.",
    };

  const data: { role?: Role; enabled?: boolean } = {};
  const entries: AuditEntry[] = [];

  if (patch.role !== undefined && patch.role !== target.role) {
    data.role = patch.role;
    entries.push({
      action: USER_ACTIONS.role,
      before: ROLE_LABELS[target.role],
      after: ROLE_LABELS[patch.role],
    });
  }
  if (patch.enabled !== undefined && patch.enabled !== target.enabled) {
    data.enabled = patch.enabled;
    entries.push({
      action: patch.enabled ? USER_ACTIONS.reactivate : USER_ACTIONS.suspend,
      before: accessLabel(target.enabled),
      after: accessLabel(patch.enabled),
    });
  }
  return { ok: true, data, entries };
}

export interface UserView {
  id: string;
  name: string;
  email: string;
  role: Role;
  enabled: boolean;
}
