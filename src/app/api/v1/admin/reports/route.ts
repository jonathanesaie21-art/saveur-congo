import type { NextRequest } from "next/server";
import { parseReportsQuery } from "@/features/reports/reports";
import { listReports } from "@/features/reports/reports-queries";
import { fail } from "@/server/http";
import { requireAction } from "@/server/require-action";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/v1/admin/reports?kind=&status=&page=&limit= */
export async function GET(request: NextRequest) {
  const auth = await requireAction("contribution.review");
  if (!auth.ok) return auth.response;
  try {
    const page = await listReports(
      parseReportsQuery(new URL(request.url).searchParams),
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