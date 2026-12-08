import type { NextRequest } from "next/server";
import { toFieldErrors } from "@/features/contributions/contribution-schema";
import { PUBLIC_ID_PATTERN } from "@/features/contributions/tracking";
import { decisionSchema } from "@/features/moderation/moderation";
import {
  decideModeration,
  getModerationDetail,
} from "@/features/moderation/moderation-queries";
import { STATUS_LABELS } from "@/lib/contracts";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 10_000;
const notFound = () =>
  fail(
    404,
    { code: "NOT_FOUND", message: "Contribution introuvable." },
    NO_STORE,
  );
const internal = (error: unknown) => {
  console.error(error);
  return fail(
    500,
    { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
    NO_STORE,
  );
};

type Context = { params: Promise<{ id: string }> };

/** GET /api/v1/admin/moderation/{id} : détail (contenu, sources, droits, historique). */
export async function GET(_request: NextRequest, { params }: Context) {
  const auth = await requireAction("contribution.review");
  if (!auth.ok) return auth.response;

  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) return notFound();
  try {
    const detail = await getModerationDetail(id);
    return detail ? Response.json(detail, { headers: NO_STORE }) : notFound();
  } catch (error) {
    return internal(error);
  }
}

/** PATCH /api/v1/admin/moderation/{id} { decision, comment } : 409 si le statut a changé. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireAction("moderation.decide");
  if (!auth.ok) return auth.response;

  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) return notFound();

  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .includes("application/json")
  ) {
    return fail(
      415,
      {
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "Le corps de la requête doit être du JSON.",
      },
      NO_STORE,
    );
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return fail(
      413,
      { code: "PAYLOAD_TOO_LARGE", message: "Requête trop volumineuse." },
      NO_STORE,
    );
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(
      400,
      { code: "VALIDATION_ERROR", message: "Corps de requête JSON invalide." },
      NO_STORE,
    );
  }
  const parsed = decisionSchema.safeParse(json);
  if (!parsed.success) {
    return fail(
      400,
      {
        code: "VALIDATION_ERROR",
        message: "Certains champs sont invalides.",
        fields: toFieldErrors(parsed.error),
      },
      NO_STORE,
    );
  }

  try {
    const result = await decideModeration(id, parsed.data, auth.user);
    if (result.kind === "not_found") return notFound();
    if (result.kind === "conflict") {
      return fail(
        409,
        {
          code: "STATUS_CONFLICT",
          message: `Cette décision n'est plus possible : la contribution est « ${STATUS_LABELS[result.current]} ». Actualisez la page.`,
        },
        NO_STORE,
      );
    }
    return Response.json(result.detail, { headers: NO_STORE });
  } catch (error) {
    return internal(error);
  }
}
