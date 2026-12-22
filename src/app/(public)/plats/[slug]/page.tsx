import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState, Eyebrow } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { getPublishedRecipe } from "@/features/recipes/get-recipe";
import { isValidSlug } from "@/features/recipes/recipe-detail";
import {
  EMPTY_MESSAGES,
  formatDate,
  formatIngredient,
  needsVerification,
  SECTIONS,
  SOURCE_TYPE_LABELS,
} from "@/features/recipes/recipe-sections";
import type { RecipeDetail } from "@/lib/contracts";
import { STATUS_LABELS } from "@/lib/contracts";
import { EnlargeableImage, FeedbackActions } from "./recipe-interactive";

export const metadata = { title: "Fiche culinaire | SaveurCongo" };

type Props = { params: Promise<{ slug: string }> };

export default function PlatPage(props: Props) {
  return (
    <main>
      <Suspense
        fallback={
          <p className="mx-auto max-w-6xl px-6 py-16 text-sm text-muted">
            Chargement de la fiche…
          </p>
        }
      >
        <PlatContent {...props} />
      </Suspense>
    </main>
  );
}

function Section({
  id,
  title,
  flag,
  children,
}: {
  id: string;
  title: string;
  flag?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 id={`${id}-titre`} className="font-serif text-3xl">
          {title}
        </h2>
        {flag && (
          <span className="rounded-sm bg-warning-bg px-2 py-1 text-xs font-medium text-warning-text">
            À vérifier
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ text, action }: { text: string; action?: ReactNode }) => (
  <>
    <p className="leading-8 text-muted">{text}</p>
    {action}
  </>
);

async function PlatContent({ params }: Props) {
  await connection(); // lecture Prisma sous cacheComponents
  const { slug } = await params;
  if (!isValidSlug(slug)) notFound();

  let recipe: RecipeDetail | null = null;
  let failed = false;
  try {
    recipe = await getPublishedRecipe(slug);
  } catch (error) {
    console.error("[fiche] chargement impossible :", error);
    failed = true;
  }
  if (failed) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <EmptyState
          title="Fiche momentanément indisponible"
          text="Nous ne parvenons pas à charger cette fiche. Réessayez dans quelques instants."
          action={
            <Link href={`/plats/${slug}`} className={buttonClasses("outline")}>
              Réessayer
            </Link>
          }
        />
      </div>
    );
  }
  if (!recipe) notFound();

  const unverified = needsVerification(recipe);
  const image = recipe.media[0];
  const imageAlt =
    image?.caption || `Photographie illustrative — ${recipe.name}`;
  const proposeVariant = (
    <Link href="/contribuer" className={`${buttonClasses("outline")} mt-4`}>
      Proposer une variante <Icon name="plus" />
    </Link>
  );

  return (
    <>
      <div className="mx-auto max-w-6xl px-6 py-9">
        <Link href="/plats" className={`${buttonClasses("outline")} mb-8`}>
          ← Retour au catalogue
        </Link>
        <div className="grid items-center gap-10 md:grid-cols-2">
          <div>
            <Eyebrow>{recipe.category.name}</Eyebrow>
            <h1 className="font-serif text-5xl md:text-6xl">{recipe.name}</h1>
            <p className="my-6 text-lg leading-8">{recipe.description}</p>
            <p className="border-l-2 border-clay pl-4 text-sm leading-6">
              {STATUS_LABELS[recipe.verification]}
              {unverified
                ? " · Aucune source confirmée : informations à vérifier."
                : " · Informations rattachées à des sources."}
              <br />
              Photographie illustrative, non représentative d’une recette
              documentée.
            </p>
          </div>
          <EnlargeableImage
            src={recipe.imageUrl}
            alt={imageAlt}
            name={recipe.name}
          />
        </div>
      </div>

      <nav
        aria-label="Sections de la fiche"
        className="border-y border-forest/20"
      >
        <ul className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-6">
          {SECTIONS.map((s) => (
            <li key={s.id} className="shrink-0">
              <a
                href={`#${s.id}`}
                className="flex min-h-14 items-center text-sm hover:underline focus-visible:outline-2 focus-visible:outline-forest"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-12 lg:grid-cols-[1fr_300px]">
        <article className="min-w-0 space-y-12">
          <Section id="presentation" title="Présentation du plat">
            <p className="leading-8">{recipe.description}</p>
            <p className="mt-3 text-sm text-muted">
              Catégorie :{" "}
              <Link
                href={`/plats?category=${encodeURIComponent(recipe.category.slug)}`}
                className="underline underline-offset-4"
              >
                {recipe.category.name}
              </Link>
            </p>
          </Section>

          <Section id="ingredients" title="Ingrédients" flag={unverified}>
            {recipe.ingredients.length ? (
              <div className="border border-forest/20 bg-sand p-7">
                <ul className="space-y-3">
                  {recipe.ingredients.map((i, n) => (
                    <li key={`${i.name}-${n}`} className="flex gap-3">
                      <Icon name="leaf" /> {formatIngredient(i)}
                    </li>
                  ))}
                </ul>
                {unverified && (
                  <p className="mt-5 text-sm">
                    Liste indicative. Quantités et procédé à confirmer par une
                    source.
                  </p>
                )}
              </div>
            ) : (
              <Empty text={EMPTY_MESSAGES.ingredients} />
            )}
          </Section>

          <Section id="preparation" title="Préparation" flag={unverified}>
            {recipe.steps.length ? (
              <ol>
                {recipe.steps.map((s, n) => (
                  <li key={n} className="mb-5 flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-sm text-white">
                      {n + 1}
                    </span>
                    <p className="whitespace-pre-line pt-1 leading-7">{s}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty text={EMPTY_MESSAGES.preparation} />
            )}
          </Section>

          <Section
            id="histoire"
            title="Histoire et contexte culturel"
            flag={Boolean(recipe.history) && unverified}
          >
            {recipe.history ? (
              <p className="whitespace-pre-line leading-8">{recipe.history}</p>
            ) : (
              <Empty text={EMPTY_MESSAGES.histoire} />
            )}
            {recipe.territories.length > 0 && (
              <div className="mt-5">
                <h3 className="font-serif text-xl">Territoires associés</h3>
                <ul className="mt-2 list-disc pl-5 text-sm leading-7">
                  {recipe.territories.map((t) => (
                    <li key={t.territory.id}>
                      {t.territory.name}
                      {t.precision && ` — ${t.precision}`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          <Section id="appellations" title="Appellations locales">
            {recipe.localNames.length ? (
              <ul className="space-y-2 leading-7">
                {recipe.localNames.map((n, i) => (
                  <li key={`${n.label}-${i}`}>
                    <strong>{n.label}</strong>
                    {[n.language, n.locality].filter(Boolean).length > 0 && (
                      <span className="text-muted">
                        {" "}
                        · {[n.language, n.locality].filter(Boolean).join(", ")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text={EMPTY_MESSAGES.appellations} />
            )}
          </Section>

          <Section id="variantes" title="Les variantes">
            {recipe.variants.length ? (
              <div className="space-y-8">
                {recipe.variants.map((v) => (
                  <div key={v.id} className="border-l-2 border-forest/20 pl-5">
                    <h3 className="font-serif text-2xl">{v.name}</h3>
                    {(v.context || v.servings) && (
                      <p className="mt-1 text-sm text-muted">
                        {[
                          v.context,
                          v.servings ? `${v.servings} portion(s)` : undefined,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {v.ingredients.length > 0 && (
                      <ul className="mt-3 list-disc pl-5 text-sm leading-7">
                        {v.ingredients.map((i, n) => (
                          <li key={n}>{formatIngredient(i)}</li>
                        ))}
                      </ul>
                    )}
                    {v.steps.length > 0 && (
                      <ol className="mt-3 list-decimal pl-5 text-sm leading-7">
                        {v.steps.map((s, n) => (
                          <li key={n}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                ))}
                {proposeVariant}
              </div>
            ) : (
              <Empty text={EMPTY_MESSAGES.variantes} action={proposeVariant} />
            )}
          </Section>

          <Section id="temoignages" title="Témoignages et documentation">
            {recipe.testimonials.length ? (
              <div className="space-y-6">
                {recipe.testimonials.map((t) => (
                  <blockquote
                    key={t.id}
                    className="border-l-4 border-clay bg-paper p-5"
                  >
                    <p className="whitespace-pre-line leading-7">{t.content}</p>
                    <footer className="mt-3 text-sm text-muted">
                      {[
                        t.authorCode ? `Témoin ${t.authorCode}` : undefined,
                        formatDate(t.date),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </footer>
                  </blockquote>
                ))}
              </div>
            ) : (
              <Empty text={EMPTY_MESSAGES.temoignages} />
            )}
          </Section>

          <Section id="sources" title="Sources et références">
            {recipe.sources.length ? (
              <ul className="space-y-3 leading-7">
                {recipe.sources.map((s) => (
                  <li key={s.id}>
                    <span className="text-sm text-muted">
                      {SOURCE_TYPE_LABELS[s.type]} ·{" "}
                    </span>
                    <strong>{s.title}</strong>
                    {s.reference && (
                      <span className="text-sm"> — {s.reference}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty text={EMPTY_MESSAGES.sources} />
            )}
          </Section>
        </article>

        <aside>
          <div className="border-t-4 border-clay bg-sand p-6 lg:sticky lg:top-6">
            <Icon name="book" />
            <h2 className="my-4 font-serif text-2xl">Une mémoire collective</h2>
            <p className="mb-5 text-sm leading-7">
              Vous connaissez ce plat ? Aidez-nous à enrichir sa documentation.
            </p>
            <Link
              href="/contribuer"
              className={`${buttonClasses("primary")} w-full`}
            >
              Partager un savoir
            </Link>
            <FeedbackActions recipeId={recipe.id} recipeName={recipe.name} />
          </div>
        </aside>
      </div>
    </>
  );
}
