import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { StatusBadge } from "@/components/ui";
import { PUBLIC_ID_PATTERN } from "@/features/contributions/tracking";
import { FEEDBACK_KIND_LABELS, canTreat } from "@/features/reports/reports";
import { getReportDetail } from "@/features/reports/reports-queries";
import { REPORT_REASON_LABELS, ROLE_LABELS } from "@/lib/contracts";
import { can } from "@/lib/permissions";
import { TreatForm } from "./treat-form";

export const metadata = { title: "Examen d'un retour | SaveurCongo" };

const date = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Brazzaville",
  });

type Props = { params: Promise<{ id: string }> };

export default function ReportDetailPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
      <ReportDetailContent {...props} />
    </Suspense>
  );
}

async function ReportDetailContent({ params }: Props) {
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  if (!can(role, "contribution.review")) redirect("/admin");

  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) notFound();
  const item = await getReportDetail(id);
  if (!item) notFound();

  return (
    <>
      <Link
        href="/admin/reports"
        className="text-sm underline underline-offset-4"
      >
        ← Retour aux corrections et signalements
      </Link>
      <h1 className="mt-4 font-serif text-4xl lg:text-5xl">
        {FEEDBACK_KIND_LABELS[item.kind]} · {item.recipeName}
      </h1>
      <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>{item.id}</span>
        <span aria-hidden="true">·</span>
        <span>Reçu le {date(item.submittedAt)}</span>
        <StatusBadge status={item.status} />
      </p>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_380px]">
        <article className="rounded-sm border border-forest/10 bg-white p-6">
          {item.reason && (
            <section>
              <h2 className="font-serif text-2xl">Motif</h2>
              <p className="mt-3">{REPORT_REASON_LABELS[item.reason]}</p>
            </section>
          )}
          <section className="mt-8 first:mt-0">
            <h2 className="font-serif text-2xl">Message</h2>
            <p className="mt-3 whitespace-pre-line leading-7">{item.content}</p>
          </section>
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Source ou référence</h2>
            <p className="mt-3 whitespace-pre-line leading-7">
              {item.reference || (
                <span className="text-muted">Non renseignée.</span>
              )}
            </p>
          </section>
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Contact</h2>
            <p className="mt-3">
              {item.email || (
                <span className="text-muted">Aucune adresse laissée.</span>
              )}
            </p>
          </section>
          <p className="mt-8 text-sm">
            <Link
              href={`/plats/${item.recipeSlug}`}
              className="underline underline-offset-4"
              target="_blank"
              rel="noreferrer"
            >
              Voir la fiche publique
            </Link>
          </p>
        </article>

        <aside className="space-y-8">
          <section className="rounded-sm border border-forest/10 bg-white p-6">
            <h2 className="font-serif text-2xl">Traitement</h2>
            {can(role, "moderation.decide") && canTreat(item.status) ? (
              <TreatForm id={item.id} />
            ) : (
              <p className="mt-3 text-sm text-muted">
                {canTreat(item.status)
                  ? "Votre rôle ne permet pas de traiter ce retour."
                  : "Ce retour est déjà traité."}
              </p>
            )}
            <p className="mt-4 text-xs leading-5 text-muted">
              Traiter un retour ne modifie jamais la fiche : toute modification
              passe par l&apos;éditeur de fiches.
            </p>
          </section>

          <section className="rounded-sm border border-forest/10 bg-white p-6">
            <h2 className="font-serif text-2xl">Historique</h2>
            {item.history.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                Aucune action enregistrée.
              </p>
            ) : (
              <ol className="mt-4 space-y-4">
                {item.history.map((h) => (
                  <li
                    key={h.id}
                    className="border-l-2 border-forest/20 pl-4 text-sm"
                  >
                    <p className="font-semibold">{h.action}</p>
                    <p className="text-muted">
                      {h.actorName}
                      {h.actorRole !== "SYSTEME" &&
                        ` · ${ROLE_LABELS[h.actorRole]}`}{" "}
                      · {date(h.date)}
                    </p>
                    {h.comment && (
                      <p className="mt-1 whitespace-pre-line">{h.comment}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}