import type { NextRequest } from "next/server";
import { listRecipes } from "@/features/recipes/list-recipes";
import type { ApiError } from "@/lib/contracts";

const fail = (status: number, error: ApiError["error"]) => Response.json({ error }, { status });

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Number(params.get("page") ?? 1);
  const limit = Number(params.get("limit") ?? 12);

  if (!Number.isInteger(page) || page < 1 || page > 10_000 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    return fail(400, { code: "VALIDATION_ERROR", message: "Pagination invalide." });
  }

  const text = (key: string) => params.get(key)?.trim().slice(0, 100) || undefined;

  try {
    return Response.json(
      await listRecipes({
        page,
        limit,
        query: text("query"),
        ingredient: text("ingredient"),
        category: text("category"),
        department: text("department"),
        locality: text("locality"),
      }),
    );
  } catch (error) {
    console.error(error);
    return fail(500, { code: "INTERNAL_ERROR", message: "Une erreur est survenue." });
  }
}
