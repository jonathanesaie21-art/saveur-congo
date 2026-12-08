import type { NextRequest } from "next/server";
import { categoryInputSchema } from "@/features/recipes-admin/recipe-admin";
import {
  createCategory,
  listCategories,
} from "@/features/recipes-admin/recipe-admin-queries";
import {
  internalError,
  NO_STORE,
  readBody,
  respond,
} from "@/features/recipes-admin/route-helpers";
import { requireAction } from "@/server/require-action";

/** GET : liste (nécessaire à l'éditeur de fiche) ; POST : création (Administrateur). */
export async function GET() {
  const auth = await requireAction("draft.write");
  if (!auth.ok) return auth.response;
  try {
    return Response.json(await listCategories(), { headers: NO_STORE });
  } catch (error) {
    return internalError(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAction("category.manage");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, categoryInputSchema);
  if (!body.ok) return body.response;
  try {
    return respond(await createCategory(body.data, auth.user), 201);
  } catch (error) {
    return internalError(error);
  }
}
