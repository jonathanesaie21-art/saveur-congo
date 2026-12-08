import type { NextRequest } from "next/server";
import {
  internalError,
  NO_STORE,
  readBody,
} from "@/features/recipes-admin/route-helpers";
import { userPatchSchema } from "@/features/users/users";
import { updateUser } from "@/features/users/users-queries";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

type Context = { params: Promise<{ id: string }> };

/**
 * PATCH { role?, enabled? } : changer le rôle (Rédacteur / Modérateur) ou suspendre / réactiver l'accès.
 * 403 : compte Administrateur · 422 : tentative d'attribuer le rôle Administrateur (RG12) · 409 : compte modifié entre-temps.
 */
export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireAction("users.manage");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, userPatchSchema);
  if (!body.ok) return body.response;

  try {
    const outcome = await updateUser((await params).id, body.data, auth.user);
    switch (outcome.kind) {
      case "ok":
        return Response.json(outcome.user, { headers: NO_STORE });
      case "not_found":
        return fail(
          404,
          { code: "NOT_FOUND", message: "Utilisateur introuvable." },
          NO_STORE,
        );
      case "conflict":
        return fail(
          409,
          { code: "STATUS_CONFLICT", message: outcome.message },
          NO_STORE,
        );
      case "refused":
        return outcome.reason === "admin_protected"
          ? fail(403, { code: "FORBIDDEN", message: outcome.message }, NO_STORE)
          : fail(
              422,
              { code: "BUSINESS_RULE", message: outcome.message },
              NO_STORE,
            );
    }
  } catch (error) {
    return internalError(error);
  }
}
