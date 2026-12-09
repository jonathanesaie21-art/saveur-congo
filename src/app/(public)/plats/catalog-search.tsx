"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { fieldClasses } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { catalogHref } from "@/features/recipes/catalog-query";
import { cn } from "@/lib/cn";

/**
 * Recherche par nom en direct (anti-rebond 300 ms) ; Entrée valide tout de suite.
 * C'est un vrai formulaire GET : sans JavaScript, Entrée recharge /plats?query=…
 */
export function CatalogSearch({
  query,
  category,
}: {
  query: string;
  category: string;
}) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [value, setValue] = useState(query);
  const [sent, setSent] = useState(query); // dernière valeur envoyée à l'adresse
  const [seen, setSeen] = useState(query);

  // L'adresse a changé sans que ce soit nous (« Réinitialiser les filtres », retour arrière) : le champ suit.
  if (query !== seen) {
    setSeen(query);
    if (query !== sent) {
      setValue(query);
      setSent(query);
    }
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const push = (text: string) => {
    clearTimeout(timer.current);
    const clean = text.trim();
    setSent(clean);
    router.replace(catalogHref({ query: clean, category }), { scroll: false });
  };

  return (
    <form
      action="/plats"
      method="get"
      role="search"
      className="mt-10 max-w-4xl"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        push(value);
      }}
    >
      {category && <input type="hidden" name="category" value={category} />}
      <div className="relative">
        <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2">
          <Icon name="search" />
        </span>
        <input
          type="search"
          name="query"
          aria-label="Rechercher un plat par nom"
          placeholder="Rechercher un plat…"
          value={value}
          maxLength={100}
          autoComplete="off"
          onChange={(e) => {
            setValue(e.target.value);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => push(e.target.value), 300);
          }}
          className={cn(fieldClasses, "!mt-0 !min-h-16 !pl-14 text-lg")}
        />
      </div>
    </form>
  );
}
