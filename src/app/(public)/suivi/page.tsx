import { Suspense } from "react";
import { Eyebrow } from "@/components/ui/Feedback";
import { TrackingClient } from "./tracking-client";

export const metadata = {
  title: "Suivre ma contribution | SaveurCongo",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ id?: string }>;

export default function SuiviPage(props: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto min-h-[65vh] max-w-2xl px-6 py-16">
      <Eyebrow>Gardons le lien</Eyebrow>
      <h1 className="font-serif text-5xl">Suivre ma contribution</h1>
      <p className="mb-8 mt-5 leading-7">
        Munissez-vous de l’identifiant et du code secret affichés après votre
        envoi.
      </p>
      <Suspense fallback={<p className="text-sm text-muted">Chargement…</p>}>
        <TrackingSection {...props} />
      </Suspense>
    </main>
  );
}

async function TrackingSection({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { id } = await searchParams;
  return <TrackingClient defaultId={id?.slice(0, 20)} />;
}