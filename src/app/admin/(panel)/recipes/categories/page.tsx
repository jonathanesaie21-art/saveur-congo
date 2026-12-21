import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Suspense } from "react";
import { connection } from "next/server";
import { listCategories } from "@/features/recipes-admin/recipe-admin-queries";
import { can } from "@/lib/permissions";
import { CategoriesManager } from "./categories-manager";

export const metadata = { title: "Catégories | SaveurCongo" };

async function CategoriesContent() {
  await connection();
  if (!can((await auth())?.user?.role, "category.manage")) redirect("/admin");
  const categories = await listCategories();
  return (
    <>
      <Link
        href="/admin/recipes"
        className="text-sm underline underline-offset-4"
      >
        ← Retour aux fiches
      </Link>
      <h1 className="mt-4 font-serif text-4xl lg:text-5xl">Catégories</h1>
      <p className="mt-3 text-sm text-muted">
        Une catégorie utilisée par une fiche ou une contribution ne peut pas
        être supprimée.
      </p>
      <CategoriesManager categories={categories} />
    </>
  );
}
export default function CategoriesPage() {
  return (
    <Suspense fallback={null}>
      <CategoriesContent />
    </Suspense>
  );
}
