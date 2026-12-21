"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const DELAY_MS = 300;

/** Recherche en direct : l'URL est mise à jour 300 ms après la dernière lettre tapée. */
export function SearchBox({
  initial,
  status,
}: {
  initial: string;
  status: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [pending, startTransition] = useTransition();
  const last = useRef(initial);

  useEffect(() => {
    const clean = value.trim();
    if (clean === last.current) return;
    const timer = setTimeout(() => {
      last.current = clean;
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (clean) params.set("q", clean);
      const text = params.toString();
      startTransition(() => {
        router.replace(`/admin/contributions${text ? `?${text}` : ""}`, {
          scroll: false,
        });
      });
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [value, status, router]);

  return (
    <form
      method="get"
      action="/admin/contributions"
      role="search"
      className="flex flex-wrap gap-3"
    >
      {status && <input type="hidden" name="status" value={status} />}
      <label className="min-w-64 flex-1">
        <span className="sr-only">Rechercher un nom ou un identifiant</span>
        <input
          type="search"
          name="q"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={100}
          autoComplete="off"
          placeholder="Rechercher un nom ou un identifiant…"
          className="min-h-12 w-full rounded-sm border border-forest/25 bg-white px-4 text-base focus:border-forest focus:ring-2 focus:ring-forest/20"
        />
      </label>
      <p
        className="flex min-h-12 items-center text-sm text-muted"
        aria-live="polite"
      >
        {pending ? "Recherche…" : ""}
      </p>
    </form>
  );
}
