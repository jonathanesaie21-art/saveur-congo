import type { NextRequest } from "next/server";
import { toFieldErrors } from "@/features/contributions/contribution-schema";
import { reviseContribution } from "@/features/contributions/revise-contribution";
import {
  canResubmit,
  MAX_REVISIONS,
  revisionCount,
  revisionSchema,
} from "@/features/contributions/revision";
import { findTrackedContribution } from "@/features/contributions/track-contribution";
import {
  readTrackingCredentials,
  TRACKING_NOT_FOUND_MESSAGE,
} from "@/features/contributions/tracking";
import { fail } from "@/server/http";
import { clientIp, rateLimit } from "@/server/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 20_000;

export async function POST(request: NextRequest) {
  const limited = rateLimit(`revision:${clientIp(request.headers)}`, {
    limit: 10,
    windowMs: 15 * 60_000,
  });
  if (!limited.ok) {
    return fail(
      429,
      {
        code: "RATE_LIMITED",
        message: "Trop de tentatives. Réessayez dans quelques minutes.",
      },
      {
        ...NO_STORE,
        "Retry-After": String(limited.retryAfterSeconds),
      },
    );
  }

  const credentials = readTrackingCredentials(request);
  if (credentials.kind === "missing") {
    return fail(
      400,
      {
        code: "VALIDATION_ERROR",
        message: "Identifiant et code secret requis.",
      },
      NO_STORE,
    );
  }
  if (credentials.kind === "invalid") {
    return fail(
      404,
      { code: "NOT_FOUND", message: TRACKING_NOT_FOUND_MESSAGE },
      NO_STORE,
    );
  }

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
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return fail(
      413,
      { code: "PAYLOAD_TOO_LARGE", message: "Réponse trop volumineuse." },
      NO_STORE,
    );
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return fail(
      413,
      { code: "PAYLOAD_TOO_LARGE", message: "Réponse trop volumineuse." },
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
  const parsed = revisionSchema.safeParse(json);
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
    const row = await findTrackedContribution(
      credentials.publicId,
      credentials.secret,
    );
    if (!row)
      return fail(
        404,
        { code: "NOT_FOUND", message: TRACKING_NOT_FOUND_MESSAGE },
        NO_STORE,
      );

    if (!canResubmit(row.status)) {
      return fail(
        409,
        {
          code: "STATUS_CONFLICT",
          message: "Aucune correction n'est demandée pour cette contribution.",
        },
        NO_STORE,
      );
    }
    if (revisionCount(row.payload) >= MAX_REVISIONS) {
      return fail(
        422,
        {
          code: "BUSINESS_RULE",
          message:
            "Le nombre maximal de réponses est atteint. Contactez l'équipe éditoriale.",
        },
        NO_STORE,
      );
    }

    const view = await reviseContribution(row, parsed.data);
    if (!view) {
      return fail(
        409,
        {
          code: "STATUS_CONFLICT",
          message:
            "Le statut de la contribution vient de changer. Consultez à nouveau le suivi.",
        },
        NO_STORE,
      );
    }
    return Response.json(view, { headers: NO_STORE });
  } catch (error) {
    console.error(error);
    return fail(
      500,
      { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
      NO_STORE,
    );
  }
}
