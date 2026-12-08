import type { NextRequest } from "next/server";
import { parseListQuery } from "@/features/moderation/moderation";
import { listModeration } from "@/features/moderation/moderation-queries";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/v1/admin/moderation?status=&q=&page=&limit= : contributions à modérer. */
export async function GET(request: NextRequest) {
  const result = await requireAction("contribution.review");
  if (!result.ok) return result.response;

  try {
    const page = await listModeration(
      parseListQuery(new URL(request.url).searchParams),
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
