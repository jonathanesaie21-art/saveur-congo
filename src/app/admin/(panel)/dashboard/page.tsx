import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { ModerationTable, StatCard } from "@/components/admin";
import { Icon } from "@/components/ui/Icon";
import { buttonClasses } from "@/components/ui/Button";
import { auditScope } from "@/features/audit/audit";
import { listAudit } from "@/features/audit/audit-queries";
import {
  EMPTY_COUNTS,
  buildQuickLinks,
  buildTiles,
  buildTodos,
  type DashboardCounts,
} from "@/features/dashboard/dashboard";
import { getDashboardCounts } from "@/features/dashboard/dashboard-queries";
import { listModeration } from "@/features/moderation/moderation-queries";
import {
  ROLE_LABELS,
  type AuditLogEntry,
  type ModerationItem,
} from "@/lib/contracts";
import { can } from "@/lib/permissions";

export const metadata = { title: "Tableau de bord | SaveurCongo" };

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Brazzaville",
  });

const card = "rounded-md border border-forest/15 bg-white p-6 md:p-8";

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  const userId = session?.user?.id;
  if (!role || !userId) redirect("/admin");

  let counts: DashboardCounts = EMPTY_COUNTS;
  let latest: ModerationItem[] = [];
  let activity: AuditLogEntry[] = [];
  let unavailable = false;
  try {
    [counts, latest, activity] = await Promise.all([
      getDashboardCounts(),
      can(role, "contribution.review")
        ? listModeration({ q: "", page: 1, limit: 4 }).then((p) => p.data)
        : Promise.resolve([]),
      can(role, "audit.read_own")
        ? listAudit(
            { page: 1, limit: 4 },
            auditScope({ id: userId }, can(role, "audit.read_all")),
          ).then((p) => p.data)
        : Promise.resolve([]),
    ]);
  } catch (error) {
    console.error("[admin/dashboard] données indisponibles :", error);
    unavailable = true;
  }

  const tiles = buildTiles(role, counts);
  const todos = buildTodos(role, counts);
  const links = buildQuickLinks(role);

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">Tableau de bord</h1>
      <p className="mt-4 text-lg text-muted">
        Bienvenue, prenons soin de notre mémoire culinaire.
      </p>

      {unavailable && (
        <p
          role="alert"
          className="mt-6 rounded-sm border border-danger/30 bg-white p-4 text-sm text-danger"
        >
          Les chiffres sont momentanément indisponibles. Actualisez la page dans
          un instant.
        </p>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <StatCard
            key={t.label}
            label={t.label}
            value={unavailable ? "–" : t.value}
            icon={t.icon}
            href={t.href}
            linkComponent={Link}
          />
        ))}
      </div>

      {can(role, "audit.read_own") && (
        <section className={`${card} mt-8`} aria-labelledby="activite">
          <div className="flex items-center justify-between gap-4">
            <h2 id="activite" className="font-serif text-3xl">
              Activité récente
            </h2>
            <Link
              href="/admin/history"
              className="text-sm underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-clay"
            >
              Tout voir
            </Link>
          </div>
          {activity.length === 0 ? (
            <p className="mt-6 text-muted">
              Aucune activité enregistrée pour le moment.
            </p>
          ) : (
            <ol className="mt-6 divide-y divide-forest/10 border-t border-forest/10">
              {activity.map((h) => (
                <li key={h.id} className="flex gap-4 py-5">
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sage/60"
                    aria-hidden="true"
                  >
                    <Icon name="clock" />
                  </span>
                  <div>
                    <p className="font-semibold">
                      {h.action} · {h.target}
                    </p>
                    <p className="text-muted">
                      {h.actorName}
                      {h.actorRole !== "SYSTEME" &&
                        ` · ${ROLE_LABELS[h.actorRole]}`}
                      {h.comment ? ` · ${h.comment}` : ""}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {dateLabel(h.date)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {todos.length > 0 && (
        <section className={`${card} mt-8`} aria-labelledby="todo">
          <h2 id="todo" className="font-serif text-3xl">
            Actions à effectuer
          </h2>
          <ul className="mt-6 divide-y divide-forest/10 border-t border-forest/10">
            {todos.map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className="flex items-center justify-between gap-4 py-5 focus-visible:ring-2 focus-visible:ring-clay"
                >
                  <span>
                    <span className="block font-semibold">
                      {unavailable ? "–" : t.title}
                    </span>
                    <span className="block text-muted">{t.hint}</span>
                  </span>
                  <Icon name="arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {can(role, "contribution.review") && (
        <section
          className="mt-8 overflow-hidden rounded-md border border-forest/15 bg-white"
          aria-labelledby="dernieres"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 p-6 md:p-8">
            <h2 id="dernieres" className="font-serif text-3xl">
              Dernières contributions
            </h2>
            <Link
              href="/admin/contributions"
              className={buttonClasses("outline")}
            >
              Voir toutes les contributions <Icon />
            </Link>
          </div>
          <ModerationTable
            items={latest}
            linkComponent={Link}
            getHref={(item) => `/admin/contributions/${item.id}`}
          />
        </section>
      )}

      {links.length > 0 && (
        <nav aria-label="Raccourcis" className="mt-8 flex flex-wrap gap-4">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={buttonClasses("outline")}
            >
              <Icon name={l.icon} /> {l.label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
