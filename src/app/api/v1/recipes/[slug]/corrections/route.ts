import type { NextRequest } from "next/server";
import { handleFeedback } from "@/features/reports/public-route";

/** POST /api/v1/recipes/{slug}/corrections : public, limité en débit, ne modifie jamais la fiche. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  return handleFeedback(request, (await params).slug, "CORRECTION");
}