import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";

export const metadata = {
  title: "À propos | SaveurCongo",
  description:
    "Pourquoi SaveurCongo existe et comment les savoirs culinaires de la République du Congo sont recueillis, examinés puis publiés.",
};

const ENGAGEMENTS = [
  {
    title: "Citer les sources",
    text: "Chaque fiche indique d'où viennent les informations. Un plat n'est rattaché à un territoire que si une source le permet.",
  },
  {
    title: "Respecter les auteurs",
    text: "Les textes et les photographies sont utilisés dans le respect des droits de celles et ceux qui les ont créés.",
  },
  {
    title: "Examiner avant de publier",
    text: "Une proposition n'apparaît pas automatiquement sur le site. Elle est d'abord relue.",
  },
];

const ETAPES = [
  {
    title: "Vous proposez",
    text: "Une recette, une appellation, une photographie ou un souvenir, sans avoir à créer de compte.",
  },
  {
    title: "La proposition est examinée",
    text: "Elle est relue, et vous pouvez suivre votre contribution.",
  },
  {
    title: "Le savoir est partagé",
    text: "Une fois intégré à une fiche et autorisé à la publication, il peut être consulté par tous.",
  },
];

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16 lg:py-24">
      <header className="max-w-3xl">
        <Eyebrow>À propos de SaveurCongo</Eyebrow>
        <h1 className="font-serif text-5xl leading-[1.08] md:text-6xl">
          La mémoire de notre patrimoine{" "}
          <em className="text-clay-text">culinaire.</em>
        </h1>
        <p className="mt-8 text-xl leading-9 text-muted">
          Un geste appris en regardant, une recette transmise à voix basse, un
          souvenir autour d&apos;une table : une grande part de la cuisine de la
          République du Congo vit dans la mémoire de celles et ceux qui la
          pratiquent. SaveurCongo veut en garder la trace et aider à la
          transmettre.
        </p>
      </header>

      <section className="mt-20 grid gap-8 md:grid-cols-[1fr_2fr]">
        <h2 className="font-serif text-3xl md:text-4xl">Nos engagements</h2>
        <dl className="space-y-8">
          {ENGAGEMENTS.map((e) => (
            <div key={e.title}>
              <dt className="font-serif text-2xl text-forest">{e.title}</dt>
              <dd className="mt-2 leading-7 text-muted">{e.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-20 grid gap-8 md:grid-cols-[1fr_2fr]">
        <h2 className="font-serif text-3xl md:text-4xl">
          De votre cuisine à la fiche
        </h2>
        <ol className="space-y-8">
          {ETAPES.map((etape, i) => (
            <li key={etape.title} className="flex gap-5">
              <span aria-hidden="true" className="font-serif text-3xl text-clay-text">
                {i + 1}
              </span>
              <div>
                <h3 className="font-serif text-2xl">{etape.title}</h3>
                <p className="mt-2 leading-7 text-muted">{etape.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-24 text-center">
        <h2 className="mx-auto max-w-2xl font-serif text-4xl">
          Vous connaissez un plat, un geste, une histoire&nbsp;?
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link href="/contribuer" className={buttonClasses("primary")}>
            Partager un savoir <Icon name="plus" />
          </Link>
          <Link href="/plats" className={buttonClasses("outline")}>
            Découvrir les plats <Icon />
          </Link>
        </div>
      </section>
    </main>
  );
}
