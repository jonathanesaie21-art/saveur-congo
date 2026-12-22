/** Logo SaveurCongo sur fond vert (connexion et menu latéral de l'administration). */
export function AdminBrand() {
  return (
    <div className="inline-block rounded-xl bg-cream p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/SaveurCongo_logo_vectorise.svg"
        alt="SaveurCongo - La mémoire de notre patrimoine culinaire"
        className="h-24 w-auto"
      />
    </div>
  );
}
