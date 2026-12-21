import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { DeleteRecipePanel } from "../delete-recipe-panel";
import { canEditRecipe } from "@/features/recipes-admin/recipe-admin";
import {
  getRecipeEditor,
  listCategories,
} from "@/features/recipes-admin/recipe-admin-queries";
import { can } from "@/lib/permissions";
import { RecipeEditor } from "../recipe-editor";
import { RecipePhotos } from "../recipe-photos";
import { prisma } from "@/server/db";

export const metadata = { title: "Fiche culinaire | SaveurCongo" };

export default function EditRecipePage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <EditRecipeContent {...props} />
    </Suspense>
  );
}

async function EditRecipeContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const role = (await auth())?.user?.role;
  if (!can(role, "draft.write")) redirect("/admin");

  const recipe = await getRecipeEditor((await params).id);
  if (!recipe) notFound();
  const categories = await listCategories();
  const photos = await prisma.media.findMany({
    where: { recipeId: recipe.id },
    orderBy: [{ isPrimary: "desc" }, { id: "asc" }],
    select: { id: true, url: true, caption: true, isPrimary: true },
  });

  return (
    <>
      <RecipeEditor
        initial={recipe}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        flags={{
          canEdit: canEditRecipe(role, recipe.status),
          canSubmit: recipe.status === "BROUILLON" && can(role, "draft.write"),
          canPublish:
            recipe.status === "A_VALIDER" && can(role, "recipe.publish"),
          canUnpublish:
            recipe.status === "PUBLIEE" && can(role, "recipe.publish"),
        }}
      />
      {can(role, "recipe.publish") && (
        <RecipePhotos recipeId={recipe.id} photos={photos} />
      )}
      {can(role, "recipe.delete") && (
        <DeleteRecipePanel
          id={recipe.id}
          name={recipe.name}
          published={recipe.status === "PUBLIEE"}
        />
      )}
    </>
  );
}
