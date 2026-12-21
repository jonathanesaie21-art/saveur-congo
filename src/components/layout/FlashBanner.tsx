"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/** Bandeau de confirmation après une inscription (?inscription=ok), fermable. */
export function FlashBanner() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  if (params.get("inscription") !== "ok" || hidden) return null;

  const close = () => {
    setHidden(true);
    const rest = new URLSearchParams(params.toString());
    rest.delete("inscription");
    router.replace(rest.size ? `${pathname}?${rest}` : pathname);
  };

  return (
    <div role="status" className="border-b border-forest/20 bg-success-bg">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 text-sm sm:px-6 lg:px-16">
        <p>
          <strong>Inscription effectuée avec succès.</strong> Bienvenue sur SaveurCongo !
        </p>
        <button type="button" onClick={close} aria-label="Fermer le message" className="min-h-11 min-w-11 text-lg">
          ×
        </button>
      </div>
    </div>
  );
}