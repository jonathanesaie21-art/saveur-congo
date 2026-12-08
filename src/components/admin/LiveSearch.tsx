"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/** Recherche en direct : l'URL est mise à jour 300 ms après la dernière lettre tapée (Entrée fonctionne aussi sans JavaScript). */
export function LiveSearch({
  basePath,
  initial,
  status,
  placeholder = "Rechercher…",
}: {
  basePath: string;
  initial: string;
  status: string;
  placeholder?: string;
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
      startTransition(() =>
        router.replace(`${basePath}${text ? `?${text}` : ""}`, {
          scroll: false,
        }),
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [value, status, basePath, router]);

  return (
    <form
      method="get"
      action={basePath}
      role="search"
      className="flex flex-wrap items-center gap-3"
    >
      {status && <input type="hidden" name="status" value={status} />}
      <label className="min-w-64 flex-1">
        <span className="sr-only">{placeholder}</span>
        <input
          type="search"
          name="q"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={100}
          autoComplete="off"
          placeholder={placeholder}
          className="min-h-12 w-full rounded-sm border border-forest/25 bg-white px-4 text-base focus:border-forest focus:ring-2 focus:ring-forest/20"
        />
      </label>
      <p className="text-sm text-muted" aria-live="polite">
        {pending ? "Recherche…" : ""}
      </p>
    </form>
  );
}
