import { auth } from "@/auth";
import type { ApiError } from "@/lib/contracts";
import { can, type Action } from "@/lib/permissions";
import { isSessionRevoked } from "@/features/settings/settings";
import { prisma } from "@/server/db";

const fail = (status: number, error: ApiError["error"]) => Response.json({ error }, { status });

/**
 * Autorisation réelle d'un Route Handler : le serveur est la seule source de vérité.
 * Le rôle du jeton peut être périmé (compte désactivé ou rôle changé depuis la
 * connexion) : on relit donc le compte en base avant toute action sensible.
 *
 *   const result = await requireAction("recipe.publish");
 *   if (!result.ok) return result.response;
 *   const { user } = result;
 */
export async function requireAction(action: Action) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false as const, response: fail(401, { code: "UNAUTHENTICATED", message: "Connexion requise." }) };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, enabled: true, passwordChangedAt: true },
  });
  if (!user || !user.enabled || isSessionRevoked(session.user.signedAt, user.passwordChangedAt)) {
    return { ok: false as const, response: fail(401, { code: "UNAUTHENTICATED", message: "Connexion requise." }) };
  }
  if (!can(user.role, action)) {
    return { ok: false as const, response: fail(403, { code: "FORBIDDEN", message: "Action non autorisée." }) };
  }
  return { ok: true as const, user };
}
