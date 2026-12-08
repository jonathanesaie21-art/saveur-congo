import type { NextRequest } from "next/server";
import { findTrackedContribution } from "@/features/contributions/track-contribution";
import {
  readTrackingCredentials,
  toTrackView,
  TRACKING_NOT_FOUND_MESSAGE,
} from "@/features/contributions/tracking";
import { fail } from "@/server/http";
import { clientIp, rateLimit } from "@/server/rate-limit";

// Ces réponses concernent un contributeur précis : jamais de cache.
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const limited = rateLimit(`track:${clientIp(request.headers)}`, {
    limit: 20,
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
    return Response.json(toTrackView(row), { headers: NO_STORE });
  } catch (error) {
    console.error(error);
    return fail(
      500,
      { code: "INTERNAL_ERROR", message: "Une erreur est survenue." },
      NO_STORE,
    );
  }
}
