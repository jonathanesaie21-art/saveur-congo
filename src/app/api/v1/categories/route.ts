import { listCategories } from "@/features/categories/list-categories";
import { fail } from "@/server/http";

export async function GET() {
  try {
    return Response.json({ data: await listCategories() });
  } catch (error) {
    console.error(error);
    return fail(500, {
      code: "INTERNAL_ERROR",
      message: "Une erreur est survenue.",
    });
  }
}
