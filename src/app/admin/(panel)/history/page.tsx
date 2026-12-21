import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { buttonClasses } from "@/components/ui/Button";
import { DataTable } from "@/components/ui";
import { EmptyState } from "@/components/ui/Feedback";
import {
  AUDIT_ACTIONS,
  auditScope,
  parseAuditQuery,
} from "@/features/audit/audit";
import { listAudit, listAuditActors } from "@/features/audit/audit-queries";
import { ROLE_LABELS, type AuditLogEntry } from "@/lib/contracts";
import { can } from "@/lib/permissions";

export const metadata = { title: "Historique | SaveurCongo" };

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Brazzaville",
  });

const href = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== "" && v !== 1) search.set(k, String(v));
  const text = search.toString();
  return `/admin/history${text ? `?${text}` : ""}`;
};

const control =
  "mt-2 min-h-12 w-full rounded-sm border border-forest/25 bg-white px-4 text-base focus:border-forest focus:ring-2 focus:ring-forest/20";

type HistoryPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default function HistoryPage(props: HistoryPageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <HistoryContent {...props} />
    </Suspense>
  );
}

async function HistoryContent({ searchParams }: HistoryPageProps) {
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  const userId = session?.user?.id;
  if (!userId || !can(role, "audit.read_own")) redirect("/admin");
  const readAll = can(role, "audit.read_all");

  const raw = await searchParams;
  const query = parseAuditQuery(
    new URLSearchParams(
      Object.entries(raw).filter(
        (e): e is [string, string] => typeof e[1] === "string",
      ),
    ),
  );
  const [{ data, meta }, actors] = await Promise.all([
    listAudit(query, auditScope({ id: userId }, readAll)),
    readAll ? listAuditActors() : Promise.resolve([]),
  ]);

  const filters = {
    action: query.action,
    actor: readAll ? query.actorId : undefined,
    from: query.from,
    to: query.to,
  };

  const columns = [
    {
      key: "date",
      header: "Date",
      render: (e: AuditLogEntry) => (
        <span className="whitespace-nowrap">{dateLabel(e.date)}</span>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (e: AuditLogEntry) => (
        <>
          <span className="block font-semibold">{e.action}</span>
          {e.comment && (
            <span className="mt-1 block text-xs text-muted">« {e.comment} »</span>
          )}
        </>
      ),
    },
    {
      key: "actor",
      header: "Responsable",
      render: (e: AuditLogEntry) => (
        <>
          {e.actorName}
          <span className="mt-1 block text-xs text-muted">
            {e.actorRole === "SYSTEME" ? "Système" : ROLE_LABELS[e.actorRole]}
          </span>
        </>
      ),
    },
    { key: "target", header: "Élément", render: (e: AuditLogEntry) => e.target },
    {
      key: "change",
      header: "Ancien → nouveau statut",
      render: (e: AuditLogEntry) =>
        e.before || e.after ? `${e.before || "—"} → ${e.after || "—"}` : "—",
    },
  ];

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">Historique</h1>
      <p className="mt-3 text-sm text-muted">
        {readAll
          ? "Toutes les décisions et actions de l'équipe."
          : "Vos propres actions."}
      </p>

      <div className="mt-8 rounded-sm border border-forest/10 bg-white">
        <form
          key={`${filters.action ?? ""}|${filters.actor ?? ""}|${filters.from ?? ""}|${filters.to ?? ""}`}
          method="get"
          action="/admin/history"
          className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        >
          <label className="text-sm font-medium">
            Type d&apos;action
            <select name="action" defaultValue={query.action ?? ""} className={control}>
              <option value="">Toutes</option>
              {AUDIT_ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          {readAll && (
            <label className="text-sm font-medium">
              Utilisateur
              <select name="actor" defaultValue={query.actorId ?? ""} className={control}>
                <option value="">Tous</option>
                {actors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-sm font-medium">
            Du
            <input type="date" name="from" defaultValue={query.from ?? ""} className={control} />
          </label>
          <label className="text-sm font-medium">
            Au
            <input type="date" name="to" defaultValue={query.to ?? ""} className={control} />
          </label>
          <div className="flex gap-3">
            <button type="submit" className={buttonClasses("primary")}>
              Filtrer
            </button>
            <Link href="/admin/history" className={buttonClasses("outline")}>
              Réinitialiser
            </Link>
          </div>
        </form>
        <p className="px-5 pb-4 text-sm text-muted" aria-live="polite">
          {meta.total} entrée(s)
        </p>

        <DataTable
          rows={data}
          columns={columns}
          getRowId={(e) => e.id}
          empty={<EmptyState text="Aucune entrée ne correspond aux critères." />}
        />

        {meta.totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between gap-3 border-t border-forest/10 p-5 text-sm"
          >
            {meta.page > 1 ? (
              <Link className={buttonClasses("outline")} href={href({ ...filters, page: meta.page - 1 })}>
                ← Précédent
              </Link>
            ) : (
              <span />
            )}
            <span>
              Page {meta.page} sur {meta.totalPages}
            </span>
            {meta.page < meta.totalPages ? (
              <Link className={buttonClasses("outline")} href={href({ ...filters, page: meta.page + 1 })}>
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