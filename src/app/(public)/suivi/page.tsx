import { Eyebrow } from "@/components/ui/Feedback";
import { TrackingClient } from "./tracking-client";

export const metadata = {
  title: "Suivre ma contribution | SaveurCongo",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ id?: string }>;

export default async function SuiviPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { id } = await searchParams;

  return (
    <main className="mx-auto min-h-[65vh] max-w-2xl px-6 py-16">
      <Eyebrow>Gardons le lien</Eyebrow>
      <h1 className="font-serif text-5xl">Suivre ma contribution</h1>
      <p className="mb-8 mt-5 leading-7">
        Munissez-vous de l’identifiant et du code secret affichés après votre
        envoi.
      </p>
      <TrackingClient defaultId={id?.slice(0, 20)} />
    </main>
  );
}
