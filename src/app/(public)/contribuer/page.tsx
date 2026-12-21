import { Eyebrow } from "@/components/ui/Feedback";
import { ContributionForm } from "./contribution-form";

export const metadata = {
  title: "Partager un savoir | SaveurCongo",
  description:
    "Proposez un plat, une variante, une appellation, une photographie ou un témoignage culinaire.",
};

export default function ContribuerPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-[1220px] px-6 py-14 lg:py-20">
      <Eyebrow>Chaque savoir compte</Eyebrow>
      <h1 className="font-serif text-5xl leading-[1.05] md:text-7xl">
        Participer à la mémoire culinaire
      </h1>
      <p className="mb-14 mt-6 text-xl text-muted">
        Partagez ce que vous savez, à votre rythme. Aucun compte nécessaire.
      </p>
      <ContributionForm />
    </main>
  );
}