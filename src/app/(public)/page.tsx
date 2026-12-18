import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DishCard } from "@/components/domain/DishCard";
import { buttonClasses } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { getHomeData } from "@/features/home/home-data";
import { cn } from "@/lib/cn";
import { CATEGORY_PHOTOS } from "@/lib/category-photos";

export const metadata = {
  title: "SaveurCongo | La mémoire de notre patrimoine culinaire",
  description:
    "Des plats, des gestes, des récits : découvrez les richesses culinaires de la République du Congo et aidez à les transmettre.",
};

const VALUES = [
  {
    title: "Préserver",
    text: "Garder la trace des plats, des gestes et des appellations avant qu'ils ne s'effacent.",
  },
  {
    title: "Documenter",
    text: "Chaque fiche cite ses sources et respecte les droits des auteurs.",
  },
  {
    title: "Transmettre",
    text: "Un savoir partagé, examiné puis publié pour les générations à venir.",
  },
];

/**
 * Image d'ambiance (fichiers à déposer dans public/images/). Le texte alternatif la signale comme illustrative.
 * Effet : l'image avance (zoom lent) puis recule, en boucle ; désactivé si l'utilisateur réduit les animations.
 */
function Ambiance({
  src,
  label,
  className,
}: {
  src: string;
  label: string;
  className?: string;
}) {
  return (
    <figure className={cn("relative overflow-hidden bg-sage", className)}>
      <Photo
        src={src}
        alt={`Photographie illustrative — ${label}`}
        className="motion-safe:animate-zoom-loop"
      />
    </figure>
  );
}

export default function HomePage() {
  return (
    <main>
      {/* Hero */}
      <section className="mx-auto grid max-w-[1440px] items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:px-16 lg:py-24">
        <div>
          <Eyebrow>Les saveurs ont une histoire</Eyebrow>
          <h1 className="font-serif text-5xl leading-[1.05] md:text-7xl">
            La mémoire de notre patrimoine{" "}
            <em className="text-clay-text">culinaire.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
            Des plats, des gestes, des récits. Découvrez les richesses
            culinaires de la République du Congo et aidons-les à traverser les
            générations.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/plats" className={buttonClasses("primary")}>
              Découvrir les plats <Icon />
            </Link>
            <Link href="/contribuer" className={buttonClasses("outline")}>
              Partager un savoir <Icon name="plus" />
            </Link>
          </div>
        </div>
        <Ambiance
          src="/images/accueil-hero.jpg"
          label="un plat congolais"
          className="aspect-[4/3] rounded-t-[999px] rounded-b-md"
        />
      </section>

      {/* Bandeau de valeurs */}
      <section aria-label="Nos valeurs" className="bg-forest text-cream">
        <ul className="mx-auto grid max-w-[1440px] gap-8 px-6 py-10 md:grid-cols-3 lg:px-16">
          {VALUES.map((v) => (
            <li key={v.title}>
              <p className="font-serif text-2xl">{v.title}</p>
              <p className="mt-2 text-sm leading-6 text-[#d9e2d5]">{v.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Sélection de plats et catégories : lues en base, sous Suspense (cacheComponents) */}
      <Suspense
        fallback={
          <p className="px-6 py-16 text-center text-sm text-muted">
            Chargement…
          </p>
        }
      >
        <Catalogue />
      </Suspense>

      {/* Section « mémoire » */}
      <section id="memoire" className="grid scroll-mt-8 lg:grid-cols-2">
        <Ambiance
          src="/images/accueil-memoire.jpg"
          label="une cuisine"
          className="min-h-72 lg:min-h-[28rem]"
        />
        <div className="bg-forest px-6 py-16 text-cream lg:px-16 lg:py-24">
          <Eyebrow>Au-delà de la recette</Eyebrow>
          <h2 className="font-serif text-4xl md:text-5xl">
            La mémoire <em>derrière les plats.</em>
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-8 text-[#e8eee4]">
            Un geste appris en regardant. Une recette transmise à voix basse. Un
            souvenir autour d&apos;une table. Notre patrimoine vit dans les
            savoirs de celles et ceux qui le font vivre.
          </p>
        </div>
      </section>

      {/* Appel à contribuer */}
      <section className="px-6 py-20 text-center">
        <Icon name="leaf" className="mx-auto !h-10 !w-10 text-clay-text" />
        <h2 className="mx-auto mt-6 max-w-2xl font-serif text-4xl md:text-5xl">
          Et si votre savoir devenait notre mémoire ?
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
          Une recette, une appellation, une photographie ou un souvenir : chaque
          contribution compte.
        </p>
        <Link
          href="/contribuer"
          className={cn(buttonClasses("primary"), "mt-8")}
        >
          Participer à la mémoire culinaire <Icon name="plus" />
        </Link>
        <p className="mt-4 text-sm text-muted">
          Sans créer de compte · Chaque proposition est examinée
        </p>
      </section>
    </main>
  );
}

async function Catalogue() {
  await connection(); // lecture en base : rendu à chaque requête, jamais pré-généré
  const { recipes, categories } = await getHomeData();
  return (
    <>
      {recipes.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-6 py-16 lg:px-16">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-serif text-4xl md:text-5xl">
              Une sélection de plats
            </h2>
            <Link
              href="/plats"
              className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
            >
              Voir tous les plats →
            </Link>
          </div>
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {recipes.map((recipe, i) => (
              <DishCard
                key={recipe.id}
                recipe={recipe}
                index={i}
                href={`/plats/${recipe.slug}`}
                linkComponent={Link}
              />
            ))}
          </div>
        </section>
      )}

      {categories.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-6 pb-20 lg:px-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-2">
            <h2 className="font-serif text-4xl md:text-5xl">
              Explorer les saveurs
            </h2>
            <p className="text-sm text-muted">
              À chaque envie, une découverte.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((c, i) => {
              const photo = CATEGORY_PHOTOS[c.slug];
              return (
                <li key={c.id}>
                  <Link
                    href={`/plats?category=${c.slug}`}
                    className={cn(
                      "group relative isolate flex min-h-48 flex-col justify-between overflow-hidden border border-forest/15 p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest",
                      photo
                        ? "bg-forest text-white shadow-md motion-safe:transition-shadow hover:shadow-xl"
                        : "bg-sand",
                    )}
                  >
                    {photo && (
                      <>
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 -z-20 bg-cover bg-center motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                          style={{ backgroundImage: `url(${photo})` }}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 -z-10 bg-linear-to-t from-black/75 via-black/30 to-black/10"
                        />
                      </>
                    )}
                    <Icon
                      name={i % 2 === 0 ? "leaf" : "bowl"}
                      className={photo ? "text-white" : "text-clay-text"}
                    />
                    <span className="flex items-center justify-between gap-2 font-medium">
                      {c.name}
                      <Icon className="motion-safe:transition motion-safe:group-hover:translate-x-1" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
