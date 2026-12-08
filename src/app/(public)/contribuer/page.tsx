import { Eyebrow } from "@/components/ui/Feedback";
import { ContributionForm } from "./contribution-form";

export const metadata = {
  title: "Partager un savoir | SaveurCongo",
  description:
    "Proposez un plat, une variante, une appellation, une photographie ou un témoignage culinaire.",
};

export default function ContribuerPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-2xl px-6 py-16">
      <Eyebrow>Transmettre</Eyebrow>
      <h1 className="font-serif text-5xl">Partager un savoir</h1>
      <p className="mb-10 mt-5 leading-7">
        Aucun compte n&apos;est nécessaire. Votre contribution sera examinée
        avant toute publication.
      </p>
      <ContributionForm />
    </main>
  );
}
