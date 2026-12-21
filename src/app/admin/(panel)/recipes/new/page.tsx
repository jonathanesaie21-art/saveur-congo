import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { listCategories } from "@/features/recipes-admin/recipe-admin-queries";
import { can } from "@/lib/permissions";
import { RecipeEditor } from "../recipe-editor";

export const metadata = { title: "Nouvelle fiche | SaveurCongo" };

export default function NewRecipePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <NewRecipeContent />
    </Suspense>
  );
}

async function NewRecipeContent() {
  await connection();
  const role = (await auth())?.user?.role;
  if (!can(role, "draft.write")) redirect("/admin");

  const categories = await listCategories();

  return (
    <RecipeEditor
      initial={null}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      flags={{
        canEdit: true,
        // Une nouvelle fiche s'enregistre d'abord ; la transmission et la publication se font ensuite, sur la page de la fiche.
        canSubmit: false,
        canPublish: false,
        canUnpublish: false,
      }}
    />
  );
}