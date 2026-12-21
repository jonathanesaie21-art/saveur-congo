import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { StatusBadge } from "@/components/ui";
import { PUBLIC_ID_PATTERN } from "@/features/contributions/tracking";
import {
  listAttachableRecipes,
  listContributionMedia,
} from "@/features/media/media-queries";
import { allowedDecisions } from "@/features/moderation/moderation";
import { getModerationDetail } from "@/features/moderation/moderation-queries";
import {
  CONTRIBUTION_TYPE_LABELS,
  ROLE_LABELS,
  type ContributionStatus,
} from "@/lib/contracts";
import { can } from "@/lib/permissions";
import { MediaRights } from "./media-rights";
import { MediaAttach } from "./media-attach";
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
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  if (!can(role, "contribution.review")) redirect("/admin");

  const id = (await params).id.toUpperCase();
  if (!PUBLIC_ID_PATTERN.test(id)) notFound();
  const item = await getModerationDetail(id);
  if (!item) notFound();

  const media = await listContributionMedia(item.id);
  const canDecide = can(role, "moderation.decide");
  const canAttach = can(role, "recipe.publish");
  const recipes =
    canAttach && media.length ? await listAttachableRecipes() : [];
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
            <h2 className="font-serif text-2xl">Photographies</h2>
            {media.length === 0 ? (
              <p className="mt-3 text-muted">Aucune photographie jointe.</p>
            ) : (
              <ul className="mt-4 grid gap-6 sm:grid-cols-2">
                {media.map((m) => (
                  <li key={m.id} className="border border-forest/15 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.url}
                      alt={m.caption || "Photographie jointe à la contribution"}
                      className="aspect-[4/3] w-full bg-sand object-cover"
                    />
                    <p className="mt-3 text-sm">{m.caption || "Sans légende"}</p>
                    <p className="text-xs text-muted">
                      Auteur : {m.author || "non indiqué"}
                    </p>
                    <MediaRights
                      id={m.id}
                      declared={m.rightsDeclared}
                      verified={m.rightsVerified}
                      canDecide={canDecide}
                    />
                                        {canAttach && (
                    <MediaAttach
                        id={m.id}
                        rightsVerified={m.rightsVerified}
                        recipeId={m.recipeId}
                        recipeName={m.recipe?.name ?? null}
                        isPrimary={m.isPrimary}
                        recipes={recipes}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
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