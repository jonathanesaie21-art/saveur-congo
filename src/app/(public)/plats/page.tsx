import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { DishCard } from "@/components/domain/DishCard";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState, Eyebrow } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { listCategories } from "@/features/categories/list-categories";
import {
  CATALOG_PAGE_SIZE,
  catalogHref,
  hasFilters,
  parseCatalogParams,
} from "@/features/recipes/catalog-query";
import { listRecipes } from "@/features/recipes/list-recipes";
import { cn } from "@/lib/cn";
import { CatalogSearch } from "./catalog-search";

export const metadata = {
  title: "Découvrir les plats | SaveurCongo",
  description:
    "Parcourez les plats du patrimoine culinaire congolais : recherche par nom et filtre par catégorie.",
};

type PlatsProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function PlatsPage(props: PlatsProps) {
  return (
    <main className="mx-auto max-w-[1440px] px-6 py-12 lg:px-16 lg:py-16">
      <Eyebrow>Le répertoire des saveurs</Eyebrow>
      <h1 className="font-serif text-5xl md:text-7xl">Découvrir les plats</h1>
      <p className="mt-6 text-lg text-muted">
        Explorez les saveurs et les savoir-faire culinaires de la République du
        Congo.
      </p>
      <Suspense
        fallback={<p className="mt-10 text-sm text-muted">Chargement…</p>}
      >
        <PlatsContent {...props} />
      </Suspense>
    </main>
  );
}

async function PlatsContent({ searchParams }: PlatsProps) {
  await connection(); // lecture en base : rendu à chaque requête, jamais pré-généré
  const raw = await searchParams;

  let categories: Awaited<ReturnType<typeof listCategories>> = [];
  let result: Awaited<ReturnType<typeof listRecipes>> | null = null;
  const params = parseCatalogParams(raw);
  try {
    categories = await listCategories();
    const checked = parseCatalogParams(
      raw,
      categories.map((c) => c.slug),
    ); // catégorie inconnue : ignorée
    Object.assign(params, checked);
    result = await listRecipes({
      query: params.query || undefined,
      category: params.category || undefined,
      page: params.page,
      limit: CATALOG_PAGE_SIZE,
    });
  } catch (error) {
    console.error("[plats] catalogue indisponible :", error);
  }

  if (!result) {
    return (
      <div className="mt-10">
        <EmptyState
          title="Catalogue momentanément indisponible"
          text="Nous ne parvenons pas à charger les plats. Réessayez dans quelques instants."
          action={
            <Link
              href={catalogHref(params)}
              className={buttonClasses("outline")}
            >
              Réessayer
            </Link>
          }
        />
      </div>
    );
  }

  const { data, meta } = result;
  // Page trop loin (lien ancien) : on revient à la dernière page qui existe.
  if (data.length === 0 && meta.total > 0 && params.page > meta.totalPages)
    redirect(catalogHref({ ...params, page: meta.totalPages }));

  const filtered = hasFilters(params);
  const first = (meta.page - 1) * meta.limit;

  return (
    <>
      <CatalogSearch query={params.query} category={params.category} />

      {/* Filtre par catégorie */}
      <nav
        aria-label="Filtrer par catégorie"
        className="my-8 flex flex-wrap gap-3"
      >
        {[{ slug: "", name: "Tous les plats" }, ...categories].map((c) => {
          const active = params.category === c.slug;
          return (
            <Link
              key={c.slug || "tous"}
              href={catalogHref({ query: params.query, category: c.slug })}
              aria-current={active ? "true" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-sm border px-4 text-sm transition-colors",
                active
                  ? "border-forest bg-forest text-white"
                  : "border-forest/20 hover:bg-[#e5e5d8]",
              )}
            >
              {c.name}
            </Link>
          );
        })}
      </nav>

      <div className="mb-10 flex flex-wrap items-center justify-between gap-2 text-muted">
        <p aria-live="polite">
          {meta.total === 0
            ? "Aucun résultat"
            : `${meta.total} plat${meta.total > 1 ? "s" : ""}${filtered ? " correspondant à votre recherche" : ""}`}
        </p>
        <p>Prochainement : recherche par ingrédient et territoire</p>
      </div>

      {meta.total === 0 ? (
        <EmptyState
          title="Aucun plat trouvé"
          text={
            filtered
              ? "Aucun plat ne correspond à votre recherche. Vérifiez l'orthographe, essayez un autre nom ou une autre catégorie."
              : "Le catalogue est en cours de constitution. Revenez bientôt, ou partagez un savoir."
          }
          action={
            filtered ? (
              <Link href="/plats" className={buttonClasses("primary")}>
                Réinitialiser les filtres
              </Link>
            ) : (
              <Link href="/contribuer" className={buttonClasses("primary")}>
                Partager un savoir <Icon name="plus" />
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {data.map((recipe, i) => (
              <DishCard
                key={recipe.id}
                recipe={recipe}
                index={first + i}
                href={`/plats/${recipe.slug}`}
                linkComponent={Link}
              />
            ))}
          </div>

          {meta.totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="mt-12 flex items-center justify-between gap-4"
            >
              {meta.page > 1 ? (
                <Link
                  href={catalogHref({ ...params, page: meta.page - 1 })}
                  className={buttonClasses("outline")}
                >
                  ← Précédent
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted">
                Page {meta.page} sur {meta.totalPages}
              </span>
              {meta.page < meta.totalPages ? (
                <Link
                  href={catalogHref({ ...params, page: meta.page + 1 })}
                  className={buttonClasses("outline")}
                >
                  Suivant →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
