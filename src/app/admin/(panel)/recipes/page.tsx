import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { LiveSearch } from "@/components/admin";
import { buttonClasses } from "@/components/ui/Button";
import { DataTable } from "@/components/ui";
import { StatusBadge } from "@/components/ui";
import { parseRecipeListQuery } from "@/features/recipes-admin/recipe-admin";
import { listRecipes } from "@/features/recipes-admin/recipe-admin-queries";
import { cn } from "@/lib/cn";
import { can } from "@/lib/permissions";

export const metadata = { title: "Fiches culinaires | SaveurCongo" };

const FILTERS = [
  { label: "Toutes", status: "" },
  { label: "Brouillons", status: "BROUILLON" },
  { label: "À valider", status: "A_VALIDER" },
  { label: "Publiées", status: "PUBLIEE" },
] as const;

const href = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== "" && v !== 1) search.set(k, String(v));
  const text = search.toString();
  return `/admin/recipes${text ? `?${text}` : ""}`;
};

type RecipesPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default function RecipesPage(props: RecipesPageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <RecipesContent {...props} />
    </Suspense>
  );
}

async function RecipesContent({ searchParams }: RecipesPageProps) {
  await connection();
  const role = (await auth())?.user?.role;
  if (!can(role, "draft.write")) redirect("/admin");

  const raw = await searchParams;
  const query = parseRecipeListQuery(
    new URLSearchParams(
      Object.entries(raw).filter(
        (e): e is [string, string] => typeof e[1] === "string",
      ),
    ),
  );
  const { data, meta } = await listRecipes(query);
  const status = query.status ?? "";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
            Patrimoine culinaire · Gestion éditoriale
          </p>
          <h1 className="mt-3 font-serif text-4xl lg:text-5xl">
            Fiches culinaires
          </h1>
        </div>
        <Link href="/admin/recipes/new" className={buttonClasses("primary")}>
          + Créer une fiche
        </Link>
      </div>

      <div className="mt-8 rounded-sm border border-forest/10 bg-white">
        <div className="space-y-5 p-5">
          <LiveSearch
            basePath="/admin/recipes"
            initial={query.q}
            status={status}
            placeholder="Rechercher une fiche…"
          />
          <div className="flex flex-wrap items-center gap-3">
            <nav
              aria-label="Filtrer par statut"
              className="flex flex-wrap gap-3"
            >
              {FILTERS.map((f) => (
                <Link
                  key={f.label}
                  href={href({ status: f.status, q: query.q })}
                  aria-current={status === f.status ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-12 items-center rounded-sm border px-5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-clay",
                    status === f.status
                      ? "border-forest bg-forest text-white"
                      : "border-forest/25 hover:bg-forest/5",
                  )}
                >
                  {f.label}
                </Link>
              ))}
            </nav>
            {can(role, "category.manage") && (
              <Link
                href="/admin/recipes/categories"
                className={buttonClasses("outline")}
              >
                Gérer les catégories
              </Link>
            )}
          </div>
          <p className="text-sm text-muted" aria-live="polite">
            {meta.total} fiche(s)
          </p>
        </div>

        <DataTable
          rows={data}
          getRowId={(r) => r.id}
          columns={[
            {
              key: "name",
              header: "Fiche culinaire",
              render: (r) => (
                <>
                  <span className="block font-semibold">{r.name}</span>
                  <span className="mt-1 block text-xs text-muted">
                    {r.slug}
                  </span>
                </>
              ),
            },
            { key: "cat", header: "Catégorie", render: (r) => r.category },
            {
              key: "status",
              header: "Statut",
              render: (r) => <StatusBadge status={r.status} />,
            },
            {
              key: "action",
              header: "Action",
              render: (r) => (
                <Link
                  href={`/admin/recipes/${r.id}`}
                  className="min-h-11 font-semibold text-forest underline underline-offset-4"
                >
                  Ouvrir →
                </Link>
              ),
            },
          ]}
          empty={
            <p className="p-10 text-center text-sm text-muted">
              Aucune fiche ne correspond aux critères.
            </p>
          }
        />

        {meta.totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between gap-3 border-t border-forest/10 p-5 text-sm"
          >
            {meta.page > 1 ? (
              <Link
                className={buttonClasses("outline")}
                href={href({ status, q: query.q, page: meta.page - 1 })}
              >
                ← Précédent
              </Link>
            ) : (
              <span />
            )}
            <span>
              Page {meta.page} sur {meta.totalPages}
            </span>
            {meta.page < meta.totalPages ? (
              <Link
                className={buttonClasses("outline")}
                href={href({ status, q: query.q, page: meta.page + 1 })}
              >
                Suivant →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </div>
    </>
  );
}
