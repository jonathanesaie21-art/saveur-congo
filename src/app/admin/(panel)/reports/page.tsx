import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { StatusBadge } from "@/components/ui";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { REPORT_REASON_LABELS } from "@/lib/contracts";
import { can } from "@/lib/permissions";
import {
  FEEDBACK_KIND_LABELS,
  parseReportsQuery,
} from "@/features/reports/reports";
import { listReports } from "@/features/reports/reports-queries";

export const metadata = { title: "Corrections et signalements | SaveurCongo" };

const KINDS = [
  { label: "Tous", kind: "" },
  { label: "Corrections", kind: "CORRECTION" },
  { label: "Signalements", kind: "SIGNALEMENT" },
] as const;
const STATUSES = [
  { label: "Tous les statuts", status: "" },
  { label: "En attente", status: "SIGNALEMENT_EN_ATTENTE" },
  { label: "Traités", status: "TRAITE" },
] as const;

const href = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "" && value !== 1)
      search.set(key, String(value));
  const text = search.toString();
  return `/admin/reports${text ? `?${text}` : ""}`;
};

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Africa/Brazzaville" });

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default function ReportsPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <ReportsContent {...props} />
    </Suspense>
  );
}

function Chip({
  active,
  to,
  children,
}: {
  active: boolean;
  to: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={to}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex min-h-12 items-center rounded-sm border px-5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-clay",
        active
          ? "border-forest bg-forest text-white"
          : "border-forest/25 hover:bg-forest/5",
      )}
    >
      {children}
    </Link>
  );
}

async function ReportsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!can(session?.user?.role, "contribution.review")) redirect("/admin");

  const raw = await searchParams;
  const query = parseReportsQuery(
    new URLSearchParams(
      Object.entries(raw).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
  );
  const { data, meta } = await listReports(query);
  const kind = query.kind ?? "";
  const status = query.status ?? "";

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">
        Corrections et signalements
      </h1>

      <div className="mt-8 rounded-sm border border-forest/10 bg-white">
        <div className="space-y-5 p-5">
          <nav aria-label="Filtrer par type" className="flex flex-wrap gap-3">
            {KINDS.map((k) => (
              <Chip
                key={k.label}
                active={kind === k.kind}
                to={href({ kind: k.kind, status })}
              >
                {k.label}
              </Chip>
            ))}
          </nav>
          <nav aria-label="Filtrer par statut" className="flex flex-wrap gap-3">
            {STATUSES.map((s) => (
              <Chip
                key={s.label}
                active={status === s.status}
                to={href({ kind, status: s.status })}
              >
                {s.label}
              </Chip>
            ))}
          </nav>
          <p className="text-sm text-muted" aria-live="polite">
            {meta.total} retour(s)
          </p>
        </div>

        {data.length === 0 ? (
          <p className="border-t border-forest/10 p-8 text-center text-muted">
            Aucun retour pour ces filtres.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-forest/10">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">
                Corrections et signalements reçus
              </caption>
              <thead className="bg-sand/50 text-xs uppercase tracking-wide">
                <tr>
                  <th scope="col" className="p-4">Type</th>
                  <th scope="col" className="p-4">Fiche</th>
                  <th scope="col" className="p-4">Message</th>
                  <th scope="col" className="p-4">Reçu le</th>
                  <th scope="col" className="p-4">Statut</th>
                </tr>
              </thead>
              <tbody>
                {data.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-forest/10 align-top"
                  >
                    <td className="p-4">
                      <Link
                        href={`/admin/reports/${item.id}`}
                        className="font-semibold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-clay"
                      >
                        {FEEDBACK_KIND_LABELS[item.kind]}
                      </Link>
                      {item.reason && (
                        <p className="text-xs text-muted">
                          {REPORT_REASON_LABELS[item.reason]}
                        </p>
                      )}
                    </td>
                    <td className="p-4">{item.recipeName}</td>
                    <td className="p-4 text-muted">{item.excerpt}</td>
                    <td className="whitespace-nowrap p-4">
                      {date(item.submittedAt)}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta.totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between gap-3 border-t border-forest/10 p-5 text-sm"
          >
            {meta.page > 1 ? (
              <Link
                className={buttonClasses("outline")}
                href={href({ kind, status, page: meta.page - 1 })}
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
                href={href({ kind, status, page: meta.page + 1 })}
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