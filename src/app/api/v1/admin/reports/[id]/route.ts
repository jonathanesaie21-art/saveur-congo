import type { NextRequest } from "next/server";
import { PUBLIC_ID_PATTERN } from "@/features/contributions/tracking";
import { treatSchema } from "@/features/reports/reports";
import {
  getReportDetail,
  treatReport,
} from "@/features/reports/reports-queries";
import {
  internalError,
  NO_STORE,
  readBody,
} from "@/features/recipes-admin/route-helpers";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const notFound = () =>
  fail(404, { code: "NOT_FOUND", message: "Retour introuvable." }, NO_STORE);

type Context = { params: Promise<{ id: string }> };

/** GET /api/v1/admin/reports/{id} : détail et historique (id = SC-XXXXXXXX). */
export async function GET(_request: NextRequest, { params }: Context) {
  const auth = await requireAction("contribution.review");
  if (!auth.ok) return auth.response;
  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) return notFound();
  try {
    const detail = await getReportDetail(id);
    return detail ? Response.json(detail, { headers: NO_STORE }) : notFound();
  } catch (error) {
    return internalError(error);
  }
}

/** PATCH /api/v1/admin/reports/{id} { comment } : marque « Traité » (409 si déjà traité). */
export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireAction("moderation.decide");
  if (!auth.ok) return auth.response;
  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) return notFound();

  const body = await readBody(request, treatSchema);
  if (!body.ok) return body.response;
  try {
    const result = await treatReport(id, body.data, auth.user);
    if (result.kind === "not_found") return notFound();
    if (result.kind === "conflict")
      return fail(
        409,
        {
          code: "STATUS_CONFLICT",
          message: "Ce retour est déjà traité. Actualisez la page.",
        },
        NO_STORE,
      );
    return Response.json(result.detail, { headers: NO_STORE });
  } catch (error) {
    return internalError(error);
  }
}