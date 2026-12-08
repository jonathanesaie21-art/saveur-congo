import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { StatusBadge } from "@/components/ui";
import { PUBLIC_ID_PATTERN } from "@/features/contributions/tracking";
import { allowedDecisions } from "@/features/moderation/moderation";
import { getModerationDetail } from "@/features/moderation/moderation-queries";
import {
  CONTRIBUTION_TYPE_LABELS,
  ROLE_LABELS,
  type ContributionStatus,
} from "@/lib/contracts";
import { can } from "@/lib/permissions";
import { ModerationActions } from "./moderation-actions";

export const metadata = { title: "Examen d'une contribution | SaveurCongo" };

const date = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Brazzaville",
  });

function Block({ title, text }: { title: string; text?: string }) {
  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mt-3 whitespace-pre-line leading-7">
        {text || <span className="text-muted">Non renseigné.</span>}
      </p>
    </section>
  );
}

export default async function ContributionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const role = session?.user?.role;
  if (!can(role, "contribution.review")) redirect("/admin");

  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) notFound();
  const item = await getModerationDetail(id);
  if (!item) notFound();

  const decisions = can(role, "moderation.decide")
    ? allowedDecisions(item.status as ContributionStatus)
    : [];

  return (
    <>
      <Link
        href="/admin/contributions"
        className="text-sm underline underline-offset-4"
      >
        ← Retour aux contributions
      </Link>
      <h1 className="mt-4 font-serif text-4xl lg:text-5xl">{item.name}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span>{item.id}</span>
        <span aria-hidden="true">·</span>
        <span>
          {item.type ? CONTRIBUTION_TYPE_LABELS[item.type] : "Contribution"}
        </span>
        <span aria-hidden="true">·</span>
        <span>Reçue le {date(item.submittedAt)}</span>
        <StatusBadge status={item.status} />
      </p>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_380px]">
        <article className="rounded-sm border border-forest/10 bg-white p-6">
          <Block title="Description" text={item.description} />
          <Block title="Ingrédients" text={item.ingredients} />
          <Block title="Préparation" text={item.preparation} />
          <Block title="Sources" text={item.sources} />
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Droits</h2>
            <p className="mt-3">
              {item.rightsDeclared
                ? "Le contributeur déclare détenir les droits ou les autorisations nécessaires."
                : "Aucune déclaration de droits."}
            </p>
          </section>
          {item.moderatorComment && (
            <section className="mt-8">
              <h2 className="font-serif text-2xl">
                Dernier commentaire visible par le contributeur
              </h2>
              <p className="mt-3 whitespace-pre-line leading-7">
                {item.moderatorComment}
              </p>
            </section>
          )}
        </article>

        <aside className="space-y-8">
          <section className="rounded-sm border border-forest/10 bg-white p-6">
            <h2 className="font-serif text-2xl">Décision</h2>
            <ModerationActions
              id={item.id}
              name={item.name}
              status={item.status as ContributionStatus}
              decisions={decisions}
            />
            <p className="mt-4 text-xs leading-5 text-muted">
              Accepter ne publie jamais automatiquement : la publication est une
              étape distincte, réservée à l&apos;Administrateur.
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
