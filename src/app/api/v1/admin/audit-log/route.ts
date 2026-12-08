import type { NextRequest } from "next/server";
import { auditScope, parseAuditQuery } from "@/features/audit/audit";
import { listAudit } from "@/features/audit/audit-queries";
import { can } from "@/lib/permissions";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/v1/admin/audit-log?action=&actor=&from=&to=&page=&limit=
 * Administrateur : tout ; Modérateur et Rédacteur : seulement leurs propres actions.
 */
export async function GET(request: NextRequest) {
  const result = await requireAction("audit.read_own");
  if (!result.ok) return result.response;
  const { user } = result;

  try {
    const page = await listAudit(
      parseAuditQuery(new URL(request.url).searchParams),
      auditScope(user, can(user.role, "audit.read_all")),
    );
    return Response.json(page, { headers: NO_STORE });
  } catch (error) {
    console.error(error);
    return fail(
      500,
      { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
      NO_STORE,
    );
  }
}