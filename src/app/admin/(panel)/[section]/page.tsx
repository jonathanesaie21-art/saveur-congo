import { notFound } from "next/navigation";
import { SECTIONS, SECTION_LABELS, type Section } from "@/lib/permissions";

// Page provisoire : remplacée rubrique par rubrique (issues #16 à #19).
export default async function SectionPlaceholder({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!(SECTIONS as readonly string[]).includes(section)) notFound();

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[.22em] text-clay-text">
        Patrimoine culinaire · Gestion éditoriale
      </p>
      <h1 className="mt-3 font-serif text-4xl lg:text-5xl">
        {SECTION_LABELS[section as Section]}
      </h1>
      <p className="mt-4 text-muted">Cette rubrique est en cours de construction.</p>
    </>
  );
}