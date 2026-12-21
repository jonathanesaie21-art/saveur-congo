import { Icon } from "../ui/Icon";

/** Logo SaveurCongo sur fond vert (connexion et menu latéral de l'administration). */
export function AdminBrand() {
  return (
    <div
      className="flex items-center gap-3"
      role="img"
      aria-label="SaveurCongo — Patrimoine culinaire"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-cream/40">
        <Icon name="bowl" className="!h-7 !w-7" />
      </span>
      <span className="font-serif text-3xl leading-none tracking-[-1px]">
        Saveur<span className="text-[#e0a37e]">Congo</span>
        <span className="mt-1.5 block font-sans text-[10px] tracking-[.24em] text-[#e0e6d9]">
          PATRIMOINE CULINAIRE
        </span>
      </span>
    </div>
  );
}
