import type { NextRequest } from "next/server";
import { categoryInputSchema } from "@/features/recipes-admin/recipe-admin";
import {
  deleteCategory,
  updateCategory,
} from "@/features/recipes-admin/recipe-admin-queries";
import {
  internalError,
  readBody,
  respond,
} from "@/features/recipes-admin/route-helpers";
import { requireAction } from "@/server/require-action";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await requireAction("category.manage");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, categoryInputSchema);
  if (!body.ok) return body.response;
  try {
    return respond(
      await updateCategory((await params).id, body.data, auth.user),
    );
  } catch (error) {
    return internalError(error);
  }
}

/** DELETE : 409 si la catégorie est utilisée par une fiche ou une contribution. */
export async function DELETE(_request: NextRequest, { params }: Context) {
  const auth = await requireAction("category.manage");
  if (!auth.ok) return auth.response;
  try {
    return respond(await deleteCategory((await params).id, auth.user));
  } catch (error) {
    return internalError(error);
  }
}
