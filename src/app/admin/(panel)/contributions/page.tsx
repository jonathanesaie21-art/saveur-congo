import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { ModerationTable } from "@/components/admin";
import { buttonClasses } from "@/components/ui/Button";
import { listModeration } from "@/features/moderation/moderation-queries";
import { parseListQuery } from "@/features/moderation/moderation";
import { SearchBox } from "./search-box";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/cn";

export const metadata = { title: "Contributions | SaveurCongo" };

const FILTERS = [
  { label: "Toutes", status: "" },
  { label: "En attente", status: "SOUMISE" },
  { label: "En examen", status: "EN_REVISION" },
  { label: "Correction demandée", status: "A_CORRIGER" },
  { label: "Acceptées", status: "ACCEPTEE" },
  { label: "Refusées", status: "REFUSEE" },
] as const;

const href = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "" && value !== 1)
      search.set(key, String(value));
  const text = search.toString();
  return `/admin/contributions${text ? `?${text}` : ""}`;
};

type ContributionsPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default function ContributionsPage(props: ContributionsPageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <ContributionsContent {...props} />
    </Suspense>
  );
}

async function ContributionsContent({ searchParams }: ContributionsPageProps) {
  await connection();
  const session = await auth();
  if (!can(session?.user?.role, "contribution.review")) redirect("/admin");

  const raw = await searchParams;
  const query = parseListQuery(
    new URLSearchParams(
      Object.entries(raw).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
  );
  const { data, meta } = await listModeration(query);
  const status = query.status ?? "";

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">Contributions</h1>

      <div className="mt-8 rounded-sm border border-forest/10 bg-white">
        <div className="space-y-5 p-5">
          <SearchBox initial={query.q} status={status} />

          <nav aria-label="Filtrer par statut" className="flex flex-wrap gap-3">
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
          <p className="text-sm text-muted" aria-live="polite">
            {meta.total} contribution(s)
          </p>
        </div>

        <ModerationTable
          items={data}
          linkComponent={Link}
          getHref={(item) => `/admin/contributions/${item.id}`}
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